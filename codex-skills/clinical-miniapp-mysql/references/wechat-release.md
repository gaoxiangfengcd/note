# WeChat Release

Use this reference for Mini Program legal domains, experience builds, ICP filing, plugins, and enterprise/service-account decisions.

## Request Domain Rules

Production and normal experience use should call:

```text
https://api.notes.jiandengcun.com
```

Miniapp API base after ICP, Nginx, HTTPS, and WeChat legal domain setup:

```js
const API_BASE = "https://api.notes.jiandengcun.com/api";
```

Add the request legal domain in WeChat Mini Program backend:

```text
微信公众平台 -> 小程序后台 -> 开发管理/开发设置 -> 服务器域名 -> request合法域名
```

Add:

```text
https://api.notes.jiandengcun.com
```

Do not include `/api` in the legal-domain entry.

## Development Exceptions

In WeChat Developer Tools, temporary testing can use:

```text
详情 -> 本地设置 -> 不校验合法域名、web-view、TLS 版本以及 HTTPS 证书
```

This is for development only. It does not replace ICP/HTTPS/legal-domain setup for release.

## ICP Filing Notes

Domain:

```text
jiandengcun.com
```

Backend subdomain:

```text
api.notes.jiandengcun.com
```

If Alibaba returns `Non-compliance ICP Filing` on 80/443, finish ICP before expecting HTTP/HTTPS domain access to work.

Trial or pay-as-you-go ECS instances may not be selectable as filing product instances. Use an ICP-eligible mainland China ECS, typically包年包月, with public IP and sufficient duration/remaining validity.

Suggested备案备注:

```text
本网站用于医手记小程序后端接口服务及产品介绍展示，主要提供个人工作记录、待办事项管理、医学工具查询等功能，不涉及新闻、出版、医疗诊疗、药品销售、金融、直播、论坛等前置审批内容。
```

## Enterprise/Service Account Notes

The user's business license is an enterprise subject:

```text
河北疆见信息科技有限公司
类型：有限责任公司（自然人独资）
统一社会信用代码：91130522MAK475M418
```

When registering WeChat official accounts or Mini Programs, select `企业`, not `个体工商户`.

To reduce repeated Mini Program certification cost, prefer registering and certifying one enterprise `服务号`, then use qualification reuse to quickly register Mini Programs when allowed by current WeChat rules.

`服务号` is a type under `公众号`; the registration entry is:

```text
mp.weixin.qq.com -> 立即注册 -> 服务号 -> 企业
```

## Speech Recognition / Plugin Notes

WechatSI plugin AppID:

```text
wx069ba97219f66d99
```

Plugin errors such as "插件未授权使用 添加插件" mean code declaration alone is not enough. Add the plugin in the Mini Program backend plugin management area, and ensure the Mini Program subject/category supports it.

Preferred implementation direction discussed for this project:

```text
Use wx.startSpeechRecognition when available, avoiding WechatSI plugin dependency.
```

Still verify actual device/base-library support before relying on the native API.

