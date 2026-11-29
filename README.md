# mcjf-status

`mcjf.site` 的**旁路状态页**。放在跟主站无关的地方（Infrlo 免费档），
用途只有一个：**主站或网盘打不开的时候，用来判断是哪一层挂了。**

不代理流量、不存文件、不碰主站代码 —— 它就是一面镜子。

线上示例：`https://mcjfinfovcgd.infrlo.com/`

## 页面结构

**1. 总体状态条**：全部服务正常 / N 项异常 / N 项不可用，右上角更新时间。

**2. 时间轴**（最近 24 小时，每格 15 分钟，共 96 格）

```
服务                24 小时前      18h        12h        6h       现在      可用率
主站  正常         ▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮   100%
论坛  正常         ▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▯▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮   96.1%
```

- 绿 = 该 15 分钟内全部探测通过；橙 = 部分失败；红 = 全部失败；灰 = 无数据
- 鼠标悬停任意格子：显示该时段的起止时间、探测次数、失败次数、平均延迟
- 右侧是可率 24 小时可用率和最近一次延迟

**3. 事件时间轴**（按时间倒序）

只记录**状态真正发生变化**的时刻，不是每次探测都刷：

```
● 11-28 22:45:05   论坛 由 正常 转为 异常
                   HTTP 503 · 890 ms
● 11-28 22:30:04   论坛 由 异常 转为 正常
● 11-28 18:00:01   网盘 由 正常 转为 不可用
                   超时 · 8.00 s
```

## 它监控什么

| 目标 | 地址 | 判定 |
|---|---|---|
| 主站 | `https://mcjf.site/` | 200 |
| 论坛 | `https://mcjf.site/mcjf/forum/` | 200 |
| 网盘 | `https://netdisk.mcjf.site/` | 200/301/302/401 |
| 反代 relay | `https://relay.mcjf.site/healthz` | 200 |
| B2 存储 | `https://s3.us-west-004.backblazeb2.com/MCJFblog/` | 200 或 403（未签名） |

默认每 60 秒探测一轮；连续失败 **2 次**才判定 `down`，避免网络抖动误报。

## 历史会保留

时间轴和事件写盘到 `data/state.json`（容器重启后恢复），只保留最近 24 小时。
纯内存也能跑：`DATA_FILE=""` 即关闭落盘，重启归零。

## 视觉

沿用主站 `mcjf.site` 的设计规范：

- 主色 `--accent:#ff6a1f`（深色 `#ff7a33`），顶部一层暖橙径向光
- 卡片 14px 圆角 + 1px 细描边 + 柔阴影
- 字体栈与主站一致（Inter / PingFang SC / 微软雅黑），延迟与时间用等宽字体
- 深浅主题变量与主站同名，localStorage 共用 `mcjf-theme` 键 —— 主站切过深色，这里自动深色
- 右上角同款日/月图标切换，`?theme=dark` 可强制指定

页面完全自包含：没有 CDN、没有外部字体、没有图片。主站挂了照样打开。

## 接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/` | 状态页 |
| GET | `/api/status` | 当前快照 JSON（含时间轴桶与事件，可跨域） |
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
| `DATA_FILE` | `./data/state.json` | 历史落盘路径，设为空字符串关闭 |

`TARGETS_JSON` 示例：

```json
[
  { "id": "site", "name": "主站", "url": "https://mcjf.site/", "expect": [200], "note": "Pages" },
  { "id": "netdisk", "name": "网盘", "url": "https://netdisk.mcjf.site/", "expect": [200,302], "note": "Tunnel" }
]
```

## 文件

| 文件 | 作用 |
|---|---|
| `server.mjs` | 探测调度、时间轴聚合、事件记录、落盘、HTTP 路由 |
| `page.mjs` | 状态页的 HTML / CSS / 前端脚本（完全自包含） |
| `package.json` | 启动命令 `node server.mjs` |

## 部署到 Infrlo

1. 把本目录**根层的 6 个文件**推到 GitHub 仓库根目录（不要上传 zip，Infrlo 不会解压）。
2. 打开 `dash.infrlo.com` → New application：
   - **私有仓库**：点 `GitHub` 卡片，安装 Infrlo GitHub App 并授权该仓库；
   - **公开仓库**：点 `Public Git URL`，填 `https://github.com/<你>/<仓库>`，仓库必须公开。
3. Runtime 选 `Node.js`，Build `npm install`，Run `npm start`，端口默认 5000，无需改。
4. 环境变量可以一个都不填。
5. 部署完打开 `https://<app>.infrlo.com/`。

> 免费档只有 0.1 vCPU / 512 MB，这台机器只做探测，别拿它跑别的东西。
