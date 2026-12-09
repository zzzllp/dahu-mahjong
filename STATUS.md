# 麻将 — STATUS

- 分类：软件工具
- 路径：`D:\Work\软件工具\麻将\`
- 状态：已完成（v1.4 已升级 yolo11s 模型 + 重叠高清分块识牌）
- 更新：2026-12-10

## 目标与约束
- 基于「大胡研习标准规则（2026-12-09）」打造手机端拍照识牌 + 算番算分 PWA。
- 严格遵循 3 番起胡（或可选自摸鸡胡 1 番）、29 种番型、8 条叠加/互斥规则、4 项可选规则、不封顶、胡家视角抓马方位与 `底数×番数×(中码N+1)` 公式。

## 已定决策与部署
- 在线 HTTPS 入口：`https://zzzllp.github.io/dahu-mahjong/`（内置 `yolo11s` 导出模型 + `labels.json` + 自托管 `ort/` WASM）。
- 高清分块识牌：原图 + 带大重叠区滑窗分块推理（过滤切缝残半张框 + 全局 NMS 去重合并），避免横排 14 张牌压缩模糊。
- 抓马按胡家视角选庄家位置：`我是庄家` / `庄在上家` / `庄在对家` / `庄在下家`。

## 关键文件
- `docs/大胡研习标准规则_20261209.md` / `docs/大胡番型表_20261209.jpg`：规则正本
- `src/engine/{types,tiles,decompose,scorer,ma,presets}.ts`：29 番型、8 条叠加规则与抓马方位引擎
- `src/vision/{yoloPostprocess,onnxRecognizer,apiRecognizer}.ts`：重叠分块预处理/切缝过滤/NMS 合并与端侧推理
- `scripts/export_onnx.py` & `.github/workflows/deploy-pages.yml`：CI 自动导出 `yolo11s_best.pt` 为 `mahjong-yolo.onnx` + `labels.json`
- `src/engine/__tests__/{scorer,ma}.test.ts` / `src/vision/__tests__/yoloPostprocess.test.ts`：单测（15/15 通过）

## 验收记录
- 已验证：`npx vitest run` 15/15 通过；`npm run build` 成功；GitHub Actions 自动导出 `yolo11s` 模型并发布 Pages 完成。
