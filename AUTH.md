# SoulAtlys 账号接入与验收

本次支持邮箱验证码、登录密码、Google、Apple。LINE 和微信暂不接入。三个渠道共用 app_user、session_token 与原有游客当日记录合并逻辑。

## 预览与上线

- `Start-SoulAtlys-LAN.cmd` 为隔离演示。测试码在页面上显示，任何能访问该环境的人都可以使用演示邮箱，严禁存放真实资料。两种外部登录在这里禁用。测试数据随服务停止清空。
- 正式服务不要启用 dev、demo-data 或开发验证码。运行 Flyway V12，部署同域的前端与 API，并用 HTTPS。确保反向代理保留 /api 路由、表单 POST 和 303 响应。不要在接入日志记录授权码、验证码、回调查询参数或请求正文。
- 以下均为服务端变量。请通过部署环境的密钥管理注入，不提交到仓库，不放在 NEXT_PUBLIC 变量中。未配置邮件时，发送会明确报错，第三方登录关闭。

| 配置 | 内容 |
| --- | --- |
| APP_EXPOSE_DEV_CODE | 正式站点设为 false |
| SMTP_USERNAME | 用 Gmail 等邮箱发验证码时填，完整邮箱地址。与 Resend 二选一，两样都填时用 SMTP |
| SMTP_PASSWORD | 对应的密码。Gmail 填 16 位应用专用密码，不是登录密码 |
| SMTP_HOST、SMTP_PORT | 默认 smtp.gmail.com 和 465，用 Gmail 时不用填。其他端口（如 587）强制 STARTTLS |
| RESEND_API_KEY | 具备发送权限的 Resend API 密钥 |
| AUTH_EMAIL_FROM | 发件人，例如 SoulAtlys <login@example.com>。用 Resend 时必填，须是已验证域名下的邮箱；用 SMTP 时可不填，默认就是 SMTP_USERNAME |
| AUTH_WEB_ORIGIN | 网页 HTTPS 来源，不带末尾斜杠，例如 https://app.example.com |
| GOOGLE_CLIENT_ID | Google OAuth Web 客户端 ID |
| GOOGLE_CLIENT_SECRET | 对应客户端密钥 |
| APPLE_SERVICE_ID | 已关联启用 Sign in with Apple 的 App ID 的 Services ID |
| APPLE_CLIENT_SECRET | 使用 Apple 团队凭证预签发的有效客户端密钥 JWT，须在过期前轮换。不要直接填 .p8 私钥 |

### 用 Resend 发验证码

1. 在 Resend 添加并验证域名，新建只有发送权限的密钥。
2. 线上：设置 `APP_EXPOSE_DEV_CODE=false`、`RESEND_API_KEY`、`AUTH_EMAIL_FROM`，重启后端。
3. 本地：把 `server/local.properties.example` 复制成 `server/local.properties`，填上密钥，用 `dev` 配置重启后端。`local.properties` 已被 Git 忽略。
4. 打开 `/api/auth/social`，应看到 `"demo":false,"mail":true`，再用自己的邮箱登录一次。发不出去时看后端日志里的「验证码没有发出」。

本地改成真实发信后，`@soulatlys.test` 演示账号收不到验证码。要用演示账号时，把 `local.properties` 里的 `app.expose-dev-code` 改回 `true`。

### 用 Gmail 发验证码

不需要域名，适合内部测试。个人 Gmail 每天大约只能发 500 封，收件人会看到这个 Gmail 地址，正式上线建议换成自有域名的发信服务。

1. 准备一个专门发信的 Gmail 账号，开启两步验证。
2. 打开 https://myaccount.google.com/apppasswords 新建应用专用密码，得到 16 位密码。
3. 后端设置 `APP_EXPOSE_DEV_CODE=false`、`SMTP_USERNAME`、`SMTP_PASSWORD`，重启。
4. 打开 `/api/auth/social`，应看到 `"demo":false,"mail":true`，再用自己的邮箱登录一次。发不出去时看后端日志里的「验证码没有发出」。

### 第三方登录

Google 的回调地址必须是 HTTPS 域名，不接受 IP 地址，所以要先有域名和证书。第三方登录还要求邮件已配置，用于同邮箱绑定确认。

将下表中的域名替换为真实站点，并在相应平台登记完全一致的回调地址。使用 Apple 隐藏邮箱时，还需要在 Apple 配置允许的发信来源并测试转发。

| 平台 | 回调 | 返回方式 |
| --- | --- | --- |
| Google | `https://app.example.com/api/auth/social/google/callback` | GET |
| Apple | `https://app.example.com/api/auth/social/apple/callback` | form_post |

## 账号规则

1. 新用户先同意条款。验证码六位，十分钟有效，同一邮箱每小时最多五次申请，累计五次错误后失效。登录只接受最后一次签发的验证码。正式邮件不在页面或日志里显示验证码。
2. 第三方登录从同一浏览器标签页发起。后端用授权码换取 ID token，使用固定提供商公钥端点验签，并核对发行方、客户端、时限及 nonce。浏览器需要原标签页中的一次性证明才能换取站内会话。
3. 密码在登录后自愿设置，规则见 [README](README.md) 的「登录」。接口为 `POST /api/auth/password/login`、`GET` 和 `PUT /api/auth/password`，数据库需要 Flyway V16。限次按邮箱计算，挡不住同一来源对大量邮箱各试几次，正式部署要在可信入口按来源限制频率。
4. 已绑定的账号按提供商及稳定用户标识查找。首次绑定必须有已验证邮箱。遇到现有同邮箱账号须再次收取邮箱验证码并确认绑定，拒绝覆盖已绑定的身份。使用不同地址或 Apple 中继地址可能产生独立账号，不自动合并不同邮箱的历史。
5. 注销删除本地渠道映射和密码。当前未保存 Apple 刷新令牌，正式开放 Apple 前还需完成开发者侧的授权撤销方案与注销联调。
6. 当前授权流程暂存在单个后端进程，五分钟内回跳，绑定确认最长十分钟。重启后需重新发起，多实例上线前需会话亲和或共享存储。发信限流按邮箱统计，正式部署另在可信入口设置按来源的频率和费用上限。

## 上线验证

- 用自有测试邮箱确认四语邮件能够送达，检查错误码、重发、重复验证、登录与退出。
- 各提供商使用批准的测试账号验证注册、拒绝授权、回跳、同邮箱绑定、Apple 隐藏邮箱与注销。不要用模拟成功替代真实回调。
- `SocialLoginTest` 覆盖本地签名令牌、过期、受众、nonce、跨浏览器、重复回调、同邮箱验证和无邮件凭据的失败行为。网页以 `/zh-Hans/login` 为例，另有 ja、en、ko。

[Resend](https://resend.com/docs/api-reference/emails/send-email) · [Gmail 应用专用密码](https://support.google.com/mail/answer/185833) · [Google](https://developers.google.com/identity/openid-connect/openid-connect) · [Apple](https://developer.apple.com/documentation/signinwithapple/verifying-a-user)
