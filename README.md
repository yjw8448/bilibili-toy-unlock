# B站 Toy 资源免三连解锁

一个脚本猫（ScriptCat）/ 油猴（Tampermonkey、Violentmonkey）用户脚本。

## 作用

B 站的 Toy 活动页（`https://www.bilibili.com/toy/*`）在领取资料前，会要求完成「关注作者 + 点赞 + 投币 + 收藏」这组三连操作并通过 SDK 校验。本脚本在页面里接管活动 SDK 的校验结果，使「检测关注和三连」直接通过，从而解锁并复制资料（提示词、网盘链接）。

## 安装

- 脚本猫：打开脚本猫扩展 →「添加新脚本」→ 粘贴 `toy-unlock.user.js` 全文保存；或从脚本站安装（发布后补充链接）。
- 油猴 / 暴力猴：在扩展管理页新建脚本，粘贴同一文件保存。
- 也可以直接把 `toy-unlock.user.js` 拖进浏览器扩展的安装页面。

安装后刷新任意 `https://www.bilibili.com/toy/*` 活动页即可。

## 使用

1. 打开 B 站的 Toy 活动页（形如 `https://www.bilibili.com/toy/xxxxxxxx/index.html?...`）。
2. 点击「获取资料」。
3. 弹窗出现后脚本会自动点击「检测关注和三连」，校验会直接通过，弹窗显示「资源已解锁」，随后复制提示词或网盘链接即可。

无需登录 B 站账号也能解锁（脚本在本地伪造校验结果，不操作你的账号，也不会真的去关注/点赞/投币/收藏）。

## 可调配置

脚本顶部的两个常量：

```js
const AUTO_VERIFY = true;         // 弹窗出现后自动点「检测关注和三连」
```

## 实现原理（简述）

- 活动页里 SDK（`toy.js`）暴露在 iframe 的 `window.toy` 上；资料弹窗逻辑会调用 `toy.getAuthorRelation()`（关注）与 `toy.getVideoUserActions()`（点赞/投币/收藏）来判断是否满足条件。脚本在 `document-start` 用 `Object.defineProperty` 抢在赋值前接管 `window.toy`，把这两个方法替换为恒返回「已满足」的 Promise。
- 顶层页面里脚本拦截 `toy-host.js` 发往 `api.bilibili.com/x/toy/sdk/...` 的 `fetch` 请求，直接返回伪造的成功 JSON 作为兜底。
- 用 `MutationObserver` 监听领取弹窗里的 `#gate-verify` 按钮，出现后自动点击。

## 兼容性

- 只在 `bilibili.com/toy/*`、`bilibilitoy.com/toy/*` 上生效。
- 若活动后续改版（接口字段、按钮 id 变化），可能需要在控制台查看 `[toy-unlock]` 日志并调整脚本。

## 许可

GPL-3.0
