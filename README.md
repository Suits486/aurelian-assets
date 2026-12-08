# 奥瑞利安大陆（Aurelian）CDN 前端资源仓库

当前版本：`v0.9.6-preview` ｜ 仓库：`Suits486/aurelian-assets` ｜ 引用：`@main`

## 目录说明
- `assets/ui/`：23 份 UI 与像素敌方立绘透明 WebP 素材
- `runtime/statusbar.html`：个人/经营双板块状态栏（经 jsDelivr 加载）
- `runtime/opening.html`：自定义开局手稿面板（第一～三幕）
- `runtime/battle.html`：正文可互动 RPG 回合制战斗战屏
- `runtime/dialogue-host.js`：正文黑银哥特对话框样式与统一头像防闪烁引擎
- `runtime/avatar_engine.js`：统一头像引擎独立副本（供后续悬浮球/异闻录等模块复用）

## CDN 加速入口（三源自动降级）
- 主源（Cloudflare 节点）：`https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/`
- 备用源 1：`https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/`
- 备用源 2：`https://fastly.jsdelivr.net/gh/Suits486/aurelian-assets@main/`
