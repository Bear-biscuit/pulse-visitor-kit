# Pulse · 多站点访客统计

[![CI](https://github.com/Bear-biscuit/pulse-visitor-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/Bear-biscuit/pulse-visitor-kit/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-AGPL--3.0--only-blue)](LICENSE)

Pulse 是一个自托管的访问统计服务。用一个后台管理多个网站，每个站点只需嵌入一段脚本。前端采用 Vue 3 和 Vite，后端使用 Node.js 内置 HTTP 服务与 SQLite。

本项目认可并支持 [LINUX DO 社区](https://linux.do/)。

![Pulse 访客、浏览量和在线人数示例，使用模拟数据](docs/preview.png)

- 按北京时间展示近 30 天趋势、今日流量排名和实时在线人数。
- 在后台预览行内、紧凑、详细三种布局和四套主题，可只采集、隐藏展示。
- 支持暂停、恢复、移入回收站和二次确认永久删除。更改管理员密码会注销全部会话。

## 本地体验

使用 Node.js 22.20+ 的 22.x 版本和 npm，在仓库根目录执行以下命令。

```sh
git clone https://github.com/Bear-biscuit/pulse-visitor-kit.git
cd pulse-visitor-kit
npm ci --prefix frontend
node backend/init.mjs
node backend/server.mjs
```

保存初始化时仅显示一次的随机密码。另开终端，在仓库根目录启动前端。

```sh
npm run dev --prefix frontend
```

打开 [http://localhost:5173](http://localhost:5173)，可以直接查看模拟数据，或登录后更改密码。请保留 localhost 这个主机名，管理接口会校验来源。开发服务器仅用于后台调试，嵌入脚本由生产构建生成。

## 接入网站

1. 按[部署与交接指南](docs/HANDOFF.md)配置 HTTPS，发布前端构建目录并代理 API。
2. 在后台添加网站，例如 `https://blog.example.org`。进入「显示设置 → 嵌入代码」，复制生成的代码。
3. 在网站正文内希望显示统计的位置放置一次脚本，刷新后检查访问趋势。以下仅为格式示例。

```html
<script defer data-site="YOUR_SITE_UUID" src="https://stats.example.org/dock.js"></script>
```

脚本默认跳过 iframe 和部分管理路径。单页应用切换路由不会自动累加浏览量。隐藏展示仍会采集，停止采集请暂停站点。

## 数据与隐私

浏览器为每个统计接口在 localStorage 保存随机标识。服务端保存站点与标识组合的哈希、最近活跃时间及聚合计数，未设置自动过期。清除浏览器存储会产生新访客。服务端不在统计库中保存 IP、页面路径或 User-Agent，反向代理日志需另行管理。

单站聚合数据会返回给接入页面。来源检查不能防止伪造请求，统计结果不适合计费。请向访客说明采集目的、存储与保留策略，并根据实际要求决定何时加载脚本。

## 开发与维护

[开发文档](docs/DEVELOPMENT.md) · [部署与交接](docs/HANDOFF.md) · [贡献指南](CONTRIBUTING.md) · [安全反馈](SECURITY.md) · [更新记录](CHANGELOG.md)

Copyright © 2026 Bear-biscuit. 本项目采用 [GNU AGPL v3.0 only](LICENSE)。如果修改后通过网络提供服务，请向交互用户显著提供该版本对应源码的免费获取方式。构建时可用 `VITE_SOURCE_URL` 指定源码地址。第三方组件保留[各自的许可声明](frontend/public/THIRD-PARTY-NOTICES.txt)。
