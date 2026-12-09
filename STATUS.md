# 麻将 — STATUS

- 分类：软件工具
- 路径：`D:\Work\软件工具\麻将\`
- 状态：已完成（v1.2 手机端 PWA 已配置 GitHub Pages 自动部署）
- 更新：2026-12-09

## 目标与约束
- 基于「大胡研习标准规则（2026-12-09）」打造手机端拍照识牌 + 算番算分 PWA。
- 严格遵循 3 番起胡（或可选自摸鸡胡 1 番）、29 种番型、8 条叠加/互斥规则、4 项可选规则、不封顶、胡家视角抓马方位与 `底数×番数×(中码N+1)` 公式。

## 已定决策与部署
- 在线 HTTPS 入口：`https://zzzllp.github.io/dahu-mahjong/`（GitHub Pages，手机打开一次后「添加到主屏幕」即可离线使用）。
- 手机优先 PWA（Vite + React + TypeScript）：核心 JS/CSS 约 283 KB（gzip ~89 KB），端侧 ONNX 引擎按需懒加载，子路径 `./` 适配完整。
- 抓马按胡家视角选庄家位置：`我是庄家` / `庄在上家` / `庄在对家` / `庄在下家`。

## 关键文件
- `docs/大胡研习标准规则_20261209.md` / `docs/大胡番型表_20261209.jpg`：规则正本
- `src/engine/{types,tiles,decompose,scorer,ma,presets}.ts`：29 番型、8 条叠加规则与抓马方位引擎
- `src/vision/{yoloPostprocess,onnxRecognizer,apiRecognizer}.ts`：端侧 ONNX 后处理/推理与云端视觉 API 客户端
- `src/App.tsx` / `src/components/{TileCard,PhotoScanModal,SettingsModal}.tsx`：移动端界面与拍照预览弹窗
- `.github/workflows/deploy-pages.yml`：推送 `main` 自动测试、构建并部署 GitHub Pages
- `src/engine/__tests__/{scorer,ma}.test.ts` / `src/vision/__tests__/yoloPostprocess.test.ts`：单测（13/13 通过）

## 验收记录
- 已验证：`npx vitest run` 13/13 通过；`npm run build` 成功；390×844 手机视口实测正常；已部署 GitHub Pages。
