# 奥瑞利安大陆（Aurelian）CDN 前端资源仓库

当前版本：`v1.0.6` ｜ 仓库：`Suits486/aurelian-assets` ｜ 引用：`@main`

## 目录说明
- `assets/ui/`：79 份透明 UI、4K 世界地图、12 枚建筑图章、5 份实绘战斗背景、开场魔法书/手稿、酒馆状态栏与魔力炉、异闻录古书/魔物立绘、魔导留声匣与总控台 WebP 素材
- `runtime/statusbar.html`：个人/经营双板块状态栏（经 jsDelivr 加载）
- `runtime/opening.html`：自定义开局手稿面板（第一～三幕）
- `runtime/battle.html`：正文可互动 RPG 回合制战斗战屏
- `runtime/dialogue-host.js`：正文黑银哥特对话框样式与统一头像防闪烁引擎
- `runtime/floating-orb.js`：魔导星盘常驻悬浮球（4K 世界地图 + 异闻录古书 + BGM 留声匣 + 总设置 + 魔法通讯器）
- `runtime/avatar_engine.js`：统一头像引擎独立副本

## CDN 加速入口（三源自动降级）
- 主源（Cloudflare 节点）：`https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/`
- 备用源 1：`https://fastly.jsdelivr.net/gh/Suits486/aurelian-assets@main/`
- 备用源 2：`https://testingcf.jsdelivr.net/gh/Suits486/aurelian-assets@main/`
