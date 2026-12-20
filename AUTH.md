# SoulAtlys 账号接入与验收

本次支持邮箱验证码、Google、Apple。LINE 和微信暂不接入。三个渠道共用 app_user、session_token 与原有游客当日记录合并逻辑。

## 预览与上线

- `Start-SoulAtlys-LAN.cmd` 为隔离演示。测试码在页面上显示，任何能访问该环境的人都可以使用演示邮箱，严禁存放真实资料。两种外部登录在这里禁用。测试数据随服务停止清空。
- 正式服务不要启用 dev、demo-data 或开发验证码。运行 Flyway V12，部署同域的前端与 API，并用 HTTPS。确保反向代理保留 /api 路由、表单 POST 和 303 响应。不要在接入日志记录授权码、验证码、回调查询参数或请求正文。
- 以下均为服务端变量。请通过部署环境的密钥管理注入，不提交到仓库，不放在 NEXT_PUBLIC 变量中。未配置邮件时，发送会明确报错，第三方登录关闭。

| 配置 | 内容 |
| --- | --- |
| APP_EXPOSE_DEV_CODE | 正式站点设为 false |
| RESEND_API_KEY | 具备发送权限的 Resend API 密钥 |
| AUTH_EMAIL_FROM | 已验证发信域名下的邮箱，例如 SoulAtlys <login@example.com> |
| AUTH_WEB_ORIGIN | 网页 HTTPS 来源，不带末尾斜杠，例如 https://app.example.com |
| GOOGLE_CLIENT_ID | Google OAuth Web 客户端 ID |
| GOOGLE_CLIENT_SECRET | 对应客户端密钥 |
| APPLE_SERVICE_ID | 已关联启用 Sign in with Apple 的 App ID 的 Services ID |
| APPLE_CLIENT_SECRET | 使用 Apple 团队凭证预签发的有效客户端密钥 JWT，须在过期前轮换。不要直接填 .p8 私钥 |

将下表中的域名替换为真实站点，并在相应平台登记完全一致的回调地址。使用 Apple 隐藏邮箱时，还需要在 Apple 配置允许的发信来源并测试转发。

| 平台 | 回调 | 返回方式 |
| --- | --- | --- |
| Google | `https://app.example.com/api/auth/social/google/callback` | GET |
| Apple | `https://app.example.com/api/auth/social/apple/callback` | form_post |

## 账号规则

1. 新用户先同意条款。验证码六位，十分钟有效，同一邮箱每小时最多五次申请，累计五次错误后失效。登录只接受最后一次签发的验证码。正式邮件不在页面或日志里显示验证码。
2. 第三方登录从同一浏览器标签页发起。后端用授权码换取 ID token，使用固定提供商公钥端点验签，并核对发行方、客户端、时限及 nonce。浏览器需要原标签页中的一次性证明才能换取站内会话。
3. 已绑定的账号按提供商及稳定用户标识查找。首次绑定必须有已验证邮箱。遇到现有同邮箱账号须再次收取邮箱验证码并确认绑定，拒绝覆盖已绑定的身份。使用不同地址或 Apple 中继地址可能产生独立账号，不自动合并不同邮箱的历史。
4. 注销删除本地渠道映射。当前未保存 Apple 刷新令牌，正式开放 Apple 前还需完成开发者侧的授权撤销方案与注销联调。
5. 当前授权流程暂存在单个后端进程，五分钟内回跳，绑定确认最长十分钟。重启后需重新发起，多实例上线前需会话亲和或共享存储。发信限流按邮箱统计，正式部署另在可信入口设置按来源的频率和费用上限。

## 上线验证

- 用自有测试邮箱确认四语邮件能够送达，检查错误码、重发、重复验证、登录与退出。
- 各提供商使用批准的测试账号验证注册、拒绝授权、回跳、同邮箱绑定、Apple 隐藏邮箱与注销。不要用模拟成功替代真实回调。
- `SocialLoginTest` 覆盖本地签名令牌、过期、受众、nonce、跨浏览器、重复回调、同邮箱验证和无邮件凭据的失败行为。网页以 `/zh-Hans/login` 为例，另有 ja、en、ko。

[Resend](https://resend.com/docs/api-reference/emails/send-email) · [Google](https://developers.google.com/identity/openid-connect/openid-connect) · [Apple](https://developer.apple.com/documentation/signinwithapple/verifying-a-user)
