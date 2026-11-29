# mcjf-status

`mcjf.site` 的**旁路状态页**。放在跟主站无关的地方（Infrlo 免费档），
用途只有一个：**主站或网盘打不开的时候，用来判断是哪一层挂了。**

不代理流量、不存文件、不碰主站代码 —— 它就是一面镜子。

线上示例：`https://mcjfinfovcgd.infrlo.com/`

## 页面结构

**1. 总体状态条**：全部服务正常 / N 项异常 / N 项不可用，右上角更新时间。

**2. 时间轴**（最近 24 小时，每格 15 分钟，共 96 格）

```
服务                        24 小时前      18h      12h       6h      现在     可用率
› MCJF 站点  6 个网址      ▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮   100%
    mcjf.site   正常 200    ▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮   100%
    mcjf1.us.ci 正常 200    ▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮   100%
  论坛          正常 200    ▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▯▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮   96.1%
```

- 同一个 `group` 的目标默认**折叠成一行**，点行（或 ⌄ 图标）展开明细；展开状态记在 `localStorage`
- 组的时间轴是组内所有网址逐格合并：任一处失败，那一格就不是全绿
- 绿 = 该 15 分钟内全部探测通过；橙 = 部分失败；红 = 全部失败；灰 = 无数据
- 鼠标悬停任意格子：显示该时段的起止时间、探测次数、失败次数、平均延迟
- 右侧是 24 小时可用率和最近一次延迟
- `?open=MCJF 站点` 可以直接带着展开状态打开（写通知、发链接用）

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

域名清单用 Cloudflare API 实查（DNS 记录 + Pages 自定义域）后逐个探测确认。**MCJF 站点**这一组是同一个 Pages 产物挂的 6 个域名，默认折叠成一行：

| 组 / 目标 | 地址 | 判定 |
|---|---|---|
| **MCJF 站点**（6 个网址，折叠） | | |
| └ mcjf.site | `https://mcjf.site/` | 200 |
| └ mcjf1.us.ci | `https://mcjf1.us.ci/` | 200 |
| └ mcjf.us.ci | `https://mcjf.us.ci/` | 200 |
| └ mcjf.cc.cd | `https://mcjf.cc.cd/` | 200 |
| └ mcjf.ccwu.cc | `https://mcjf.ccwu.cc/` | 200 |
| └ mcjfgo.cc.cd | `https://mcjfgo.cc.cd/` | 200 |
| 论坛 | `https://mcjf.site/mcjf/forum/` | 200 |
| 网盘 | `https://netdisk.mcjf.site/` | 200/301/302/401 |
| VPN | `https://vpn.mcjf.site/` | 200（独立 Pages `mcjf-locate2`） |
| 邮箱 | `https://mail.mcjf.site/` | 200（Workers 自定义域） |
| 直播流 | `https://live.mcjf.site/` | 200（`mcjf-live`，纯文本端点） |
| B2 存储 | `https://s3.us-west-004.backblazeb2.com/MCJFblog/` | 200 或 403（未签名） |

有意不监控：`netdisk.mcjf.us.ci` / `netdisk.mcjfgo.cc.cd`（Tunnel 只绑了 `netdisk.mcjf.site`，这俩恒为 530）、`2.mcjf.cc.cd`（未开代理的旧 CNAME，522）、`relay.mcjf.site`（已按要求从监控里换成 VPN）。

默认每 60 秒探测一轮（6 路并发），连续失败 **2 次**才判定 `down`，避免网络抖动误报。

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
| POST/GET | `/api/notify/test?token=<ADMIN_TOKEN>` | 发一条测试通知（需配置 `ADMIN_TOKEN`，否则 404） |
| GET | `/healthz` | 本服务自身存活 |

## 异常告警

某个目标从正常变为**不可用**（连续 2 次失败）时，立刻往你配的 Webhook 推一条通知；恢复后再推一条"已恢复，中断约 X 分钟"。
第一次失败后 **15 秒内**会补一次确认探测，所以从真挂到收到通知通常在 20 秒上下，不用等下一个 60 秒周期。

- 只在状态翻转时发；持续挂着默认每 30 分钟重复提醒一次（`NOTIFY_REPEAT_MIN=0` 关闭）
- 单次抖动（失败一次就恢复）默认不打扰；想第一次失败就报设 `NOTIFY_MIN_LEVEL=warn`
- 发送失败只写日志，不影响探测；页面底部会显示当前接的是哪个渠道

支持渠道（填 `NOTIFY_WEBHOOK` 后按域名自动识别；走了中转识别不出就加 `NOTIFY_TYPE=feishu|wecom|dingtalk|discord|slack|bark|serverchan|generic`）：

| 渠道 | `NOTIFY_WEBHOOK` 填什么 | 备注 |
|---|---|---|
| 飞书群机器人 | `https://open.feishu.cn/open-apis/bot/v2/hook/…` | 群设置 → 群机器人 → 自定义机器人；开了"签名校验"再把密钥填 `NOTIFY_SECRET` |
| 企业微信群机器人 | `https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=…` | |
| 钉钉群机器人 | `https://oapi.dingtalk.com/robot/send?access_token=…` | "加签"的密钥填 `NOTIFY_SECRET` |
| Bark（iOS） | `https://api.day.app/<Key>` | |
| Server酱（微信） | `https://sctapi.ftqq.com<SendKey>.send` | |
| Discord / Slack | 平台给的 Webhook 地址 | |
| 通用 | 任意 URL | `POST` JSON：`{"title":"…","text":"…"}` |

另可同时推 Telegram：`NOTIFY_TELEGRAM_BOT_TOKEN` + `NOTIFY_TELEGRAM_CHAT_ID`。

**边界**：状态页自己所在机器挂了，自然发不出通知——它是旁路，不是保险箱。

## 环境变量

| 变量 | 默认 | 说明 |
|---|---|---|
| `PORT` | `5000` | Infrlo 的反代指向 `0.0.0.0:5000`；平台注入 `PORT` 时以注入值为准 |
| `PROBE_INTERVAL` | `60` | 探测间隔（秒），最小 15 |
| `PROBE_CONCURRENCY` | `6` | 单轮并发探测数 |
| `TIMEOUT_MS` | `8000` | 单次探测超时 |
| `TARGETS_JSON` | 内置 5 个 | 自定义监控目标，格式见下 |
| `PAGE_TITLE` | `MCJF 状态` | 页面标题 |
| `PUBLIC` | 显示 | 设为 `0` 时隐藏卡片上的备注 |
| `DATA_FILE` | `./data/state.json` | 历史落盘路径，设为空字符串关闭 |
| `RECHECK_MS` | `15000` | 首次失败后多久补一次确认探测，`0` 关闭 |
| `NOTIFY_WEBHOOK` | 无 | 告警 Webhook 地址，不配则不发通知（渠道见上） |
| `NOTIFY_TYPE` | 按域名识别 | 强制指定渠道 |
| `NOTIFY_SECRET` | 无 | 飞书签名 / 钉钉加签密钥 |
| `NOTIFY_MIN_LEVEL` | `down` | `down`=确认宕机才报，`warn`=首次失败就报 |
| `NOTIFY_RECOVER` | `1` | 恢复时是否通知 |
| `NOTIFY_REPEAT_MIN` | `30` | 持续故障重复提醒间隔（分钟），`0` 只报一次 |
| `ADMIN_TOKEN` | 无 | 测试接口口令；不设则 `/api/notify/test` 返回 404 |
| `STATUS_URL` | 无 | 通知里附的状态页链接 |

`TARGETS_JSON` 示例（`link` 是页面"进入"按钮的跳转地址，留空则不显示；`group` 相同的目标会折叠成一行；`id` 取 `site/forum/netdisk/vpn/mail/live/b2` 会套用对应图标）：

```json
[
  { "id": "site", "name": "mcjf.site", "url": "https://mcjf.site/", "expect": [200], "note": "主域名", "link": "https://mcjf.site/", "group": "MCJF 站点" },
  { "id": "site-2", "name": "mcjf.us.ci", "url": "https://mcjf.us.ci/", "expect": [200], "note": "备用域名", "link": "https://mcjf.us.ci/", "group": "MCJF 站点" },
  { "id": "netdisk", "name": "网盘", "url": "https://netdisk.mcjf.site/", "expect": [200,302], "note": "Tunnel", "link": "https://netdisk.mcjf.site/" }
]
```

## 文件

| 文件 | 作用 |
|---|---|
| `server.mjs` | 探测调度、时间轴聚合、事件记录、落盘、HTTP 路由 |
| `page.mjs` | 状态页的 HTML / CSS / 前端脚本（完全自包含） |
| `notify.mjs` | 异常告警：多渠道 Webhook 推送、签名、节流 |
| `package.json` | 启动命令 `node server.mjs` |

## 部署到 Infrlo

1. 把本目录**根层的 7 个文件**推到 GitHub 仓库根目录（不要上传 zip，Infrlo 不会解压）。
2. 打开 `dash.infrlo.com` → New application：
   - **私有仓库**：点 `GitHub` 卡片，安装 Infrlo GitHub App 并授权该仓库；
   - **公开仓库**：点 `Public Git URL`，填 `https://github.com/<你>/<仓库>`，仓库必须公开。
3. Runtime 选 `Node.js`，Build `npm install`，Run `npm start`，端口默认 5000，无需改。
4. 环境变量可以一个都不填；要告警就填 `NOTIFY_WEBHOOK` + `ADMIN_TOKEN` + `STATUS_URL`（应用 → Settings → Environment Variables，Webhook 可标 Secret）。
5. 部署完打开 `https://<app>.infrlo.com/`，再访问一次 `https://<app>.infrlo.com/api/notify/test?token=<ADMIN_TOKEN>`，手机收到消息就通了。

> 免费档只有 0.1 vCPU / 512 MB，这台机器只做探测，别拿它跑别的东西。
