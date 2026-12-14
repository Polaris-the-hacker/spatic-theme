# Spatic Theme

Spatic 品牌网站、访客工作台与 Sub2API 独立主题。原生 HTML、CSS 与 JavaScript，无需安装前端依赖。

## 参与开发

首次贡献请先 Fork 仓库，在自己的分支开发并向 `main` 提交 Pull Request。已获写权限的协作者可直接在本仓库创建功能分支。

```sh
git clone https://github.com/Polaris-the-hacker/spatic-theme.git
cd spatic-theme
git switch -c feature/my-change
node preview.mjs
```

使用 Fork 时，将克隆地址换成自己的仓库。建议每个 PR 聚焦一个页面或交互，附上桌面和手机截图、明暗模式检查结果与复现步骤。提交前运行 `node upstream/check.mjs`，并在本机验证受影响页面。问题和设计建议可以提交至 [Issues](https://github.com/Polaris-the-hacker/spatic-theme/issues)。请勿上传真实密钥、生产配置或包含用户信息的截图。

| 功能 | 文件 |
| --- | --- |
| 首页、模型与文档 | `index.html`、`site.js`、`site.css` |
| 全屏动效 | `flow.js` |
| 共享样式与字形 | `space.css`、`type.css`、`serif.css` |
| 访客工作台 | `dashboard.html`、`dashboard.css`、`dashboard.js` |
| 上游主题与兼容检查 | `upstream/` |

## 资源与授权

`type.css` 与 `serif.css` 内附各字体的 SIL OFL 授权。`serif.css` 采用 Adobe 思源宋体简体中文子集，新文案应核对字形覆盖范围。`upstream/home.html` 与 `upstream/logo.svg` 于 2026-12-13 从 [Sub2API 对应版本](https://github.com/ranxi2001/sub2api/tree/e51db71ff7dceea1b343ad39bf48e84c0fb1ce95) 改编为静态样例与单色图标，沿用上游 LGPL v3，见 [许可正文](upstream/COPYING.LESSER) 和 [GPL v3](upstream/COPYING)。

## 本地试运行

使用 Node.js 20+，在本目录运行 `node preview.mjs`，然后访问 [首页](http://127.0.0.1:4173/) 或 [控制台](http://127.0.0.1:4173/dashboard.html)。按 Ctrl+C 停止服务。也可以直接双击 `index.html`，部分浏览器对本地文件的剪贴板和主题存储有限制。

首页提供可暂停的 WebGL 2 引力透镜动效（不支持时使用静态背景）、模型筛选、接入示例和演示入口。控制台可查看示例趋势、筛选每日明细、导出 CSV、增删或停用本地模拟密钥。示例模型、价格、用量和余额均不代表实际服务，真实密钥不应输入页面。浏览器本地仅保存主题选择与演示密钥列表。代码示例需另行配置真实服务和授权后才可调用。

## 主题适配

演示站和上游主题独立维护。将 `upstream/spatic.css` 用于原版 Sub2API 的步骤见 [主题说明](upstream/README.md)。静态页面不能替换线上登录、支付或控制台。当前没有配置自动部署。

- `node upstream/check.mjs` 运行主题离线自检。
- `node upstream/check.mjs --github` 对照 2.27.0 的固定提交。
- `node upstream/check.mjs --frontend <新版源码中的frontend目录>` 对照候选版本。发布前仍需在隔离实例验证真实登录、动态组件、用量和明暗模式。
