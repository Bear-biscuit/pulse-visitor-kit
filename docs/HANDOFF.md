# 部署与交接

适用于单实例部署。前端和 API 独立运行，对外使用同一 HTTPS 域名的根路径。请使用专用低权限账号，从仓库根目录执行命令。

| 变量 | 默认值 | 用途 |
| --- | --- | --- |
| BASE | http://localhost:5173 | 后台完整来源，生产改为 HTTPS，不含末尾斜杠 |
| BIND、PORT | 127.0.0.1、8787 | API 监听位置 |
| ADMIN_HASH_FILE | ./data/admin.hash | 初始化和运行时共用，父目录需要写权限 |
| DB_PATH | ./data/pulse.sqlite | SQLite 文件，父目录需存在 |
| VITE_SOURCE_URL | 本仓库地址 | 前端构建时的源码链接，修改版应指向实际对应源码 |

## 生产部署示例

以下使用 Linux shell 和 Caddy。将示例域名替换为实际域名。若要自定义数据路径，初始化前先设置变量，并将数据放在静态目录之外。

```sh
npm ci --prefix frontend
npm run build --prefix frontend
node backend/init.mjs
BASE=https://stats.example.org node backend/server.mjs
```

初始化只执行一次。长期运行时用进程管理器固定工作目录和环境变量，避免把初始化输出写进服务日志。将 frontend/dist 的完整内容复制到下方静态根目录，确保包含 dock.css、dock.js、visitor.js、assets 和许可文件。

```caddyfile
stats.example.org {
    handle /api/* {
        reverse_proxy 127.0.0.1:8787
    }
    handle {
        root * /srv/pulse/public
        file_server
    }
}
```

在网关为登录和采集配置限流，限制请求体，并将 API 端口保持在内网。若接入页面设置了 CSP，检查 script-src、style-src、connect-src 是否允许统计服务。修改版本应在访客可见的位置提供对应源码链接，包括只加载组件的页面。

## 验收和排障

- 登录后刷新，确认会话仍有效。403 优先检查 BASE、协议、子域名和端口，401 检查 Secure Cookie 及进程重启记录。
- 登记一个受控 HTTPS 站点并嵌入脚本。连续刷新两次，确认同一浏览器累计访客只增加一次，浏览量增加两次。检查暂停、恢复和显示设置。
- 组件不可见时，检查样式资源、隐藏模式和浏览器控制台。iframe 及 /admin、/manage、/login、/edit、/api 路径默认跳过。
- SQLite 在部分 Node 22 版本会打印实验性警告。若出现模块缺失，先检查 Node 版本。

## 备份与恢复

升级前记录当前提交，停止 API 后备份整个数据目录，包括 SQLite 的 WAL、SHM 文件（如存在）及密码哈希。限制备份读取权限。不要仅复制运行中的主库。升级后重建并同步静态资源，重启 API，按上方清单验收。

回滚时停服，保留故障现场副本，恢复配套的代码、静态资源和数据目录，核对所有权后重启。恢复旧备份会丢失备份之后的访问量，并可能恢复旧密码。忘记密码时停服，将原哈希文件移到受保护的备份位置，使用相同环境重新初始化后重启并改密。永久清除站点前先确认备份，回收站无法恢复已清除的数据。
