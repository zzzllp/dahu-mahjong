# 麻将 — STATUS

- 分类：软件工具
- 路径：`D:\Work\软件工具\麻将\`
- 状态：已完成（v1.3 已内置云端自动导出 YOLO ONNX 模型 + 自托管 WASM）
- 更新：2026-12-09

## 目标与约束
- 基于「大胡研习标准规则（2026-12-09）」打造手机端拍照识牌 + 算番算分 PWA。
- 严格遵循 3 番起胡（或可选自摸鸡胡 1 番）、29 种番型、8 条叠加/互斥规则、4 项可选规则、不封顶、胡家视角抓马方位与 `底数×番数×(中码N+1)` 公式。

## 已定决策与部署
- 在线 HTTPS 入口：`https://zzzllp.github.io/dahu-mahjong/`（开箱即带 `models/mahjong-yolo.onnx` + `models/labels.json` + 自托管 `ort/` WASM 引擎，手机拍照无需手动导模型）。
- 手机优先 PWA（Vite + React + TypeScript）：主包 JS/CSS 约 283 KB，首次点击拍照按需缓存 ONNX 模型与 WASM 运行时，之后可离线使用。
- 抓马按胡家视角选庄家位置：`我是庄家` / `庄在上家` / `庄在对家` / `庄在下家`。

## 关键文件
- `docs/大胡研习标准规则_20261209.md` / `docs/大胡番型表_20261209.jpg`：规则正本
- `src/engine/{types,tiles,decompose,scorer,ma,presets}.ts`：29 番型、8 条叠加规则与抓马方位引擎
- `src/vision/{yoloPostprocess,onnxRecognizer,apiRecognizer}.ts`：端侧 ONNX 后处理/推理（加载自托管 `./ort/` 与 `labels.json`）与云端视觉 API 客户端
- `scripts/export_onnx.py` & `.github/workflows/deploy-pages.yml`：CI 自动下载 `yolo11n_best.pt` 并导出 `mahjong-yolo.onnx` + `labels.json` 发布到 Pages
- `src/engine/__tests__/{scorer,ma}.test.ts` / `src/vision/__tests__/yoloPostprocess.test.ts`：单测（14/14 通过）

## 验收记录
- 已验证：`npx vitest run` 14/14 通过；`npm run build` 正常并打包 `dist/ort/`；已验证 GitHub Pages 在线模型、标签表与 WASM 文件均返回 HTTP 200。
