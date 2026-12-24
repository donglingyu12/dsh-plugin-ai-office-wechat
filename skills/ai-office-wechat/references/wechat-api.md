# 微信公众号接口与账号权限

最后核对官方文档：2026-12-23（页面标注的最后编辑日期为 2026-07 至 2026-11）。接口和权限会调整，正式接入前请以你账号后台实际可见的权限与官方最新文档为准。

## 1. 先确认你的账号能做什么

| 能力 | 用到的接口 | 说明 |
|---|---|---|
| 获取 `access_token` | `POST /cgi-bin/stable_token` | 服务器端调用；普通模式有效期内重复调用不会刷新 token |
| 上传封面/永久图片素材 | `POST /cgi-bin/material/add_material?type=image` | 返回永久 `media_id`（草稿的 `thumb_media_id` 必须是永久素材 ID） |
| 上传正文图片 | `POST /cgi-bin/media/uploadimg` | 返回可在正文使用的图片 URL；仅 jpg/png，<1MB |
| 新增草稿 | `POST /cgi-bin/draft/add` | 写入公众号草稿箱；**不等于发布** |
| 提交发布 | `POST /cgi-bin/freepublish/submit` | 需要账号有发布接口权限 |
| 查询发布结果 | `POST /cgi-bin/freepublish/get` | 提交成功后轮询发布状态 |

**关键限制（2025 年 7 月起）**：微信在[发布能力说明](https://developers.weixin.qq.com/doc/subscription/guide/product/publish.html)中注明：

> 2025 年 7 月起，个人主体账号、企业主体未认证账号及不支持认证的账号将被回收以上接口的调用权限。

这里的“以上接口”指 `freepublish` 发布能力相关接口。也就是说：

- **个人主体 / 未认证企业账号**：通常仍可用 API 上传素材、创建草稿；`freepublish/submit` 会被拒绝（常见错误 `48001 api unauthorized`）。本技能默认 `publish_mode: draft`，对应“自动写稿 → 你在工作台确认 → 进草稿箱 → 再到公众号后台或公众号助手确认发布”。
- **已认证的企业主体公众号/服务号**：才可能具备 `freepublish` 权限；也需要在后台确认接口权限与 IP 白名单。如要在你确认后直接提交发布，才把 `data/config.json` 的 `publish_mode` 改成 `submit`。
- 草稿接口对个人号是否可用也受账号实际权限影响；没有“保证可调用”的绝对结论。以接口返回和后台草稿箱实际出现的结果为准。

官方文档适用性截图/表格可查看：
[发布草稿](https://developers.weixin.qq.com/doc/subscription/api/public/api_freepublish_submit.html)、[发布状态查询](https://developers.weixin.qq.com/doc/subscription/api/public/api_freepublish_get.html)。

> 注意：`freepublish` 是“发布/发表”能力，不等于旧式“群发消息”（`message/mass/*`）。本技能不调用群发接口，也不会绕过平台限制或模拟网页点击。公众号后台的“定时群发”与 API 发布是两套机制；本技能的“隔日早 8 点”由 Agent 定时触发脚本完成。

## 2. 凭据从哪里来

公众号后台 → 设置与开发 → 基本配置：

1. 复制 **AppID**（不是小程序 AppID）。
2. 生成/重置 **AppSecret**（只展示一次，妥善保管）。
3. 在“IP 白名单”加入运行脚本机器的**公网出口 IP**。家庭宽带/VPN 出口 IP 可能变化，变了会报 IP 不在白名单；长期稳定运行建议放在固定出口 IP 的服务器/云电脑上运行 DSH 或其他 harness。

本项目读取凭据的优先级：
1. 环境变量 `WECHAT_APPID`、`WECHAT_APPSECRET`
2. `data/secrets.local.json`：`{"appid": "wx...", "secret": "..."}`（由 `set-credentials` 写入）

安全约定：
- 不要把 AppSecret 写进文章、prompt、`meta.json`、git 仓库或聊天消息；不要把 `secrets.local.json` 发给别人。
- 脚本只在内存里持有 `access_token`，不写入 `state.json` / `result.json`，错误信息会移除 URL 中的 token。
- 截图、录屏、汇报时打码。`.gitignore` 已忽略本地密钥文件；共享工作区时仍要自觉排除。

## 3. 本技能调用的接口细节

### 3.1 获取 access_token

```http
POST https://api.weixin.qq.com/cgi-bin/stable_token
Content-Type: application/json

{"grant_type":"client_credential","appid":"APPID","secret":"APPSECRET","force_refresh":false}
```

成功响应含 `access_token`、`expires_in`。本技能每次发稿运行换取一次新 token，不做跨天缓存。官方：[获取稳定版接口调用凭据](https://developers.weixin.qq.com/doc/subscription/api/base/api_getstableaccesstoken.html)。

### 3.2 封面：上传永久图片素材

```http
POST https://api.weixin.qq.com/cgi-bin/material/add_material?access_token=TOKEN&type=image
Content-Type: multipart/form-data  (字段名 media)
```

返回 `media_id`、`url`。草稿的 `thumb_media_id` 用这个永久 `media_id`。官方：[上传永久素材](https://developers.weixin.qq.com/doc/subscription/api/material/permanent/api_addmaterial.html)。

### 3.3 正文图片：上传发表内容中的图片

```http
POST https://api.weixin.qq.com/cgi-bin/media/uploadimg?access_token=TOKEN
Content-Type: multipart/form-data  (字段名 media)
```

返回 `url`，替换正文 `<img src>`。要求：jpg/png、**小于 1MB**；不占用永久素材库 10 万张额度。官方：[上传发表内容中的图片](https://developers.weixin.qq.com/doc/subscription/api/material/permanent/api_uploadimage.html)。

### 3.4 新增草稿

```http
POST https://api.weixin.qq.com/cgi-bin/draft/add?access_token=TOKEN
Content-Type: application/json

{"articles":[{"article_type":"news","title":"...","author":"...","digest":"...",
  "content":"<section>...</section>","thumb_media_id":"PERMANENT_MEDIA_ID",
  "need_open_comment":1,"only_fans_can_comment":0}]}
```

字段限制（官方文档 2026-11-02 版）：

| 字段 | 说明 |
|---|---|
| `title` | 必填；**总长度不超过 32 个字**；不要传 Unicode 转义字符串（`\uXXXX`），直接传真实 UTF-8 字符 |
| `author` | 可选；**不超过 16 个字** |
| `digest` | 可选但建议必填；单图文摘要**不超过 120 个字** |
| `content` | 必填；支持 HTML 标签，**必须少于 2 万字符、小于 1MB**；会去掉 JS；**图片 URL 必须来自 `media/uploadimg`，外链图片会被过滤** |
| `thumb_media_id` | `article_type` 为 `news` 时必填；必须是**永久**素材的 `media_id` |
| `content_source_url` | 可选；“阅读原文”链接，≤1KB |
| `need_open_comment` | 0 关闭（默认）/1 打开 |
| `only_fans_can_comment` | 0 所有人可评（默认）/1 仅粉丝 |
| `cover_info` | 可选；默认封面按中心裁剪，如需可传 `crop_percent_list`（如 `2.35_1`） |

成功返回 `media_id`（草稿 ID，后续 `freepublish/submit` 用它）。官方：[新增草稿](https://developers.weixin.qq.com/doc/subscription/api/draftbox/draftmanage/api_draft_add.html)。

### 3.5 提交发布并查询状态

```http
POST https://api.weixin.qq.com/cgi-bin/freepublish/submit?access_token=TOKEN
{"media_id":"草稿的 media_id"}

POST https://api.weixin.qq.com/cgi-bin/freepublish/get?access_token=TOKEN
{"publish_id":"提交返回的 publish_id"}
```

- `submit` 返回 `publish_id` **只代表发布任务提交成功，不代表已经发布成功**；微信可能后续审核失败。
- `get` 的 `publish_status`：`0` 成功、`1` 发布中、`2` 原创校验失败、`3` 常规失败、`4` 平台审核不通过、`5` 成功后用户删除所有文章、`6` 成功后系统封禁所有文章；失败时可看 `fail_idx`。
- 成功时 `article_detail.item[].article_url` 为文章永久链接。官方：[发布草稿](https://developers.weixin.qq.com/doc/subscription/api/public/api_freepublish_submit.html)、[发布状态查询](https://developers.weixin.qq.com/doc/subscription/api/public/api_freepublish_get.html)。

## 4. 本技能的幂等与重试策略

- **必须先有人工确认**：`publish`（除 `--mode local`）会先核对 `approval.json` 的内容哈希与当前 `article.md` / `meta.json` / `cover.png` / `preview.html` 是否一致；没有或已过期时返回 `status: approval_required`（退出码 3），不调用任何微信接口。确认只由 DSH 工作台的“审核通过”按钮或用户自己的审核界面写入；随后用户再点“发布”。
- 投递进度保存在当期目录 `result.json`：已上传的 `cover_media_id`、`image_map`（正文图片原路径→微信 URL）、`draft_media_id`、`publish_id`、`publish_status`。
- 重新运行 `publish` 会复用已保存的 ID，**不会重复创建草稿或重复提交发布**。若已有 `publish_id`，只查询状态。
- `draft` 模式只上传到草稿箱即成功返回；`submit` 模式提交后按 config 的 `poll_attempts`（默认 6 次）×`poll_interval_seconds`（默认 3 秒）轮询。仍为“发布中”时 `status: publishing`，之后重跑同一个 `publish` 命令即可继续查。
- 常见错误：
  - `48001 api unauthorized`：当前账号无该接口权限（发布接口最常见）。
  - `40001` / `42001`：access_token 无效/过期（重跑即可换新 token；仍失败检查凭据）。
  - `40164`：调用 IP 不在白名单。
  - `40013` / `40125`：AppID / AppSecret 不正确。
  - 草稿内容超限：检查标题/摘要/作者长度、HTML 字符数、图片大小。

## 5. 最小真实账号验证顺序（建议上线前做）

1. `office.py doctor --data-dir "$DATA" --online`：确认本机能换取 token。
2. 准备一期测试稿（可先用一篇内部测试内容），在 DSH 工作台查看文章并点“审核通过”（或由你的审核界面写入匹配的 `approval.json`），再点“发布”或运行 `office.py publish "$ISSUE" --data-dir "$DATA" --mode draft`：确认素材上传成功、后台草稿箱能看到草稿。
3. 到草稿箱预览：标题/摘要/作者/封面/正文排版/图片/评论区/“阅读原文”/AI 标识都检查一遍；不要直接发布未审校的测试稿。
4. 若账号具备发布权限且你确实需要在确认后直接提交，再将 `config.json` 的 `publish_mode` 改为 `submit`，并先用一篇测试稿验证 `freepublish` 与状态查询。个人主体或未认证账号请保持 `draft`。

> 本项目的自动化测试使用离线模拟接口验证了请求格式、状态机和幂等逻辑；没有你的公众号凭据，无法在此环境验证你账号的真实接口权限。
