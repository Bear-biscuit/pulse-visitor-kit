# 开发文档

## 代码入口

| 文件 | 职责 |
| --- | --- |
| frontend/Admin.vue、Editor.vue | 登录、改密、站点管理、展示配置 |
| frontend/App.vue、demo.js | 无需登录的模拟数据演示 |
| frontend/dock.js、Display.ce.vue | 读取脚本参数，在 Shadow DOM 中挂载可配置组件 |
| frontend/widget.js、Stats.ce.vue | 注册 visitor-stats 自定义元素，渲染指标和折线图 |
| frontend/track.js | 访客标识、首屏上报、页面可见时每 45 秒心跳 |
| backend/server.mjs | HTTP 路由、会话、SQLite 事务和聚合 |
| backend/password.mjs、init.mjs | scrypt 密码验证、原子替换和首次初始化 |

## 接口约定

所有业务接口使用 POST 和 `Content-Type: application/json`，空参数发送 `{}`。管理请求的 Origin 必须等于 BASE。登录后使用有效期 12 小时的 HttpOnly、Secure、SameSite=Strict 会话。重启服务清空内存会话。

| /api/ 下的路径 | 请求内容与行为 |
| --- | --- |
| session、login、logout | 查询 logged、以 password 登录、注销 |
| password | current 和 next，8 至 128 字符，新旧密码不能相同 |
| list | 默认返回站点数组，includeRemoved 为 true 时返回 sites 和 removed |
| create | name 和 HTTPS origin，重复返回 409，回收站已有该来源返回 410 |
| toggle、display | id 和 enabled 布尔值，或 id 和 config 对象，null 恢复默认 |
| remove、restore | 按 id 移入回收站或恢复原启用状态 |
| purge | id、domain、removedAt 必须同时匹配回收站记录 |
| visit/{id} | 来源须与登记站点一致，支持 OPTIONS 预检。提交 token 和 view 布尔值，返回 display、online、visitors、views 和 days |

展示配置示例见下方。可选值见 frontend/display.js 和后端 valid 函数，两处需同步维护。

```json
{"layout":"inline","theme":"light","position":"auto","metrics":["online","uv"],"detail":"full"}
```

## 计数与验证

sites 保存累计 UV 和 PV。visitors 按站点和访客哈希去重，daily 以 UTC+8 日历日聚合。view 为 true 才会增加 PV。同日心跳仅更新活跃时间，跨日后需重新浏览。在线窗口为 120 秒。跨站总览直接相加。display 保存样式，removed 保存移除时间及原启用状态。

```sh
node --test backend/api.test.mjs
npm ci --prefix frontend
npm run build --prefix frontend
```

测试使用内存数据库、临时密码文件和随机端口。构建按后台、独立组件、自动挂载脚本的顺序执行，后两次必须保留已有产物。提交前检查手机宽度、弹窗、改密后重新登录及跨域上报。

## 已遇到的问题

- Vue 模板的多语句事件绑定在格式化去掉分号后会编译失败。保留仓库的 Prettier 配置，格式化后重新构建。
- 固定生产域名会把其他部署的上报发往错误主机。嵌入代码取当前后台来源，脚本从自身 URL 推导 API 和样式地址。
- 旧图标包 lucide-vue-next 已弃用，现使用 @lucide/vue。更新依赖时同步提交锁文件。
- Shadow DOM 需要单独加载 dock.css。只发布 JS 会导致页面有上报却看不到组件。
