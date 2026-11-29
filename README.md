# mcjf-status

`mcjf.site` 的**旁路状态页**。放在跟主站无关的地方（Infrlo 免费档），
用途只有一个：**主站或网盘打不开的时候，用来判断是哪一层挂了。**

不代理流量、不存文件、不碰主站代码 —— 它就是一面镜子。

## 文件

| 文件 | 作用 |
|---|---|
| `server.mjs` | 探测调度、状态聚合、HTTP 路由 |
| `page.mjs` | 状态页的 HTML / CSS / 前端脚本（完全自包含） |
| `package.json` | 启动命令 `node server.mjs` |

## 视觉

沿用主站 `mcjf.site` 的设计规范：

- 主色 `--accent:#ff6a1f`（深色主题 `#ff7a33`），顶部一层暖橙径向光
- 卡片 14px 圆角 + 1px 细描边 + 柔阴影，hover 描边加深
- 字体栈与主站一致（Inter / PingFang SC / 微软雅黑），延迟数字用等宽字体
- 深浅主题变量与主站同名，localStorage 共用 `mcjf-theme` 键 —— 主站切过深色，这里自动深色
- 页面右上角有同款日/月图标切换，`?theme=dark` 可强制指定

## 它监控什么

| 目标 | 地址 | 判定 |
|---|---|---|
| 主站 | `https://mcjf.site/` | 200 |
| 论坛 | `https://mcjf.site/mcjf/forum/` | 200 |
| 网盘 | `https://netdisk.mcjf.site/` | 200/301/302/401 |
| 反代 relay | `https://relay.mcjf.site/healthz` | 200 |
| B2 存储 | `https://s3.us-west-004.backblazeb2.com/MCJFblog/` | 200 或 403（未签名） |

默认每 60 秒探测一轮，连续失败 **2 次**才判定 `down`，避免网络抖动误报。

## 页面

- 顶部一条总状态：全部正常 / N 项异常 / N 项不可用
- 每个目标一张卡：当前状态、最近延迟、平均延迟、24h 可用率、最近 60 次探测的色条
- 绿色 = 通，黄色 = 延迟 > 2.5s，红色 = 失败，灰色 = 还没探测
- 页面每 20 秒自取一次数据，也可点「立即刷新」

页面**完全自包含**：没有 CDN、没有外部字体、没有图片。主站挂了也照样打开。

## 接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/` | 状态页 |
| GET | `/api/status` | 当前快照 JSON（可跨域） |
| POST | `/api/refresh` | 立刻探测一轮 |
| GET | `/healthz` | 本服务自身存活 |

## 环境变量

| 变量 | 默认 | 说明 |
|---|---|---|
| `PORT` | `5000` | Infrlo 的反代指向 `0.0.0.0:5000`；平台注入 `PORT` 时以注入值为准 |
| `PROBE_INTERVAL` | `60` | 探测间隔（秒），最小 15 |
| `TIMEOUT_MS` | `8000` | 单次探测超时 |
| `TARGETS_JSON` | 内置 5 个 | 自定义监控目标，格式见下 |
| `PAGE_TITLE` | `MCJF 状态` | 页面标题 |
| `PUBLIC` | 显示 | 设为 `0` 时隐藏卡片上的备注 |

`TARGETS_JSON` 示例：

```json
[
  { "id": "site", "name": "主站", "url": "https://mcjf.site/", "expect": [200], "note": "Pages" },
  { "id": "netdisk", "name": "网盘", "url": "https://netdisk.mcjf.site/", "expect": [200,302], "note": "Tunnel" }
]
```

## 部署到 Infrlo

1. 把本目录**根层的 6 个文件**推到 GitHub 仓库根目录（不要上传 zip，Infrlo 不会解压）。
2. 打开 `dash.infrlo.com` → New application：
   - **私有仓库**：点 `GitHub` 卡片，安装 Infrlo GitHub App 并授权该仓库；
   - **公开仓库**：点 `Public Git URL`，填 `https://github.com/<你>/<仓库>`，仓库必须公开。
3. Runtime 选 `Node.js`，Build `npm install`，Run `npm start`，端口默认 5000，无需改。
4. 环境变量可以一个都不填。
5. 部署完打开 `https://<app>.infrlo.com/`。

## 说明

- 数据只存在内存里，重启即清空。它不需要精确历史，只需要"现在通不通"。
- 探测只发 GET，不写任何远端数据。
- 0.1 vCPU / 512 MB 足够跑，每分钟 5 个请求，几乎不耗额度。
- 主站恢复后这个页面**不会自动消失**，它只是个旁路，注意别把它当成主站的替代品。
