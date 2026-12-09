import { describe, expect, it } from 'vitest';
import {
  buildOverlapCrops,
  computeLetterboxMeta,
  filterSeamBoxes,
  mapRawLabelToTile,
  mergeTileDetections,
  postprocessYoloOutput,
} from '../yoloPostprocess';

describe('YOLO ONNX 后处理与日麻字牌映射', () => {
  it('日麻 5z/6z/7z 必须正确映射到 白/发/中，红五映射到5', () => {
    expect(mapRawLabelToTile('1z')).toBe('E');
    expect(mapRawLabelToTile('4z')).toBe('N');
    expect(mapRawLabelToTile('5z')).toBe('B');
    expect(mapRawLabelToTile('6z')).toBe('F');
    expect(mapRawLabelToTile('7z')).toBe('C');
    expect(mapRawLabelToTile('0m')).toBe('5m');
    expect(mapRawLabelToTile('UNKNOWN')).toBeNull();
  });

  it('解码 [1, 4+34, 2] 输出并按坐标从左到右排序与 NMS 去重', () => {
    const numClasses = 34;
    const numAnchors = 2;
    const data = new Float32Array((4 + numClasses) * numAnchors);
    // Anchor 0: right tile (cx=420, cy=320), class 27 ('7z' -> 红中 'C' in nikmomo_34_lex)
    data[0 * numAnchors + 0] = 420;
    data[1 * numAnchors + 0] = 320;
    data[2 * numAnchors + 0] = 60;
    data[3 * numAnchors + 0] = 90;
    data[(4 + 27) * numAnchors + 0] = 0.92;

    // Anchor 1: left tile (cx=120, cy=320), class 0 ('1m')
    data[0 * numAnchors + 1] = 120;
    data[1 * numAnchors + 1] = 320;
    data[2 * numAnchors + 1] = 60;
    data[3 * numAnchors + 1] = 90;
    data[(4 + 0) * numAnchors + 1] = 0.88;

    const meta = computeLetterboxMeta(640, 640, 640);
    const boxes = postprocessYoloOutput(data, [1, 4 + numClasses, numAnchors], meta, {
      confThreshold: 0.5,
      schema: 'nikmomo_34_lex',
    });

    expect(boxes.map((b) => b.tile)).toEqual(['1m', 'C']);
  });

  it('优先使用随模型导出的 customLabels 精确标签表', () => {
    const customLabels = ['7z', '1m'];
    const numAnchors = 2;
    const data = new Float32Array((4 + customLabels.length) * numAnchors);
    data[0 * numAnchors + 0] = 100;
    data[1 * numAnchors + 0] = 320;
    data[2 * numAnchors + 0] = 50;
    data[3 * numAnchors + 0] = 80;
    data[(4 + 0) * numAnchors + 0] = 0.91;

    const meta = computeLetterboxMeta(640, 640, 640);
    const boxes = postprocessYoloOutput(data, [1, 4 + customLabels.length, numAnchors], meta, {
      confThreshold: 0.5,
      customLabels,
    });
    expect(boxes.map((b) => b.tile)).toEqual(['C']);
  });

  it('重叠分块切分：超宽横图生成全图+3重叠块，切口边缘半张框过滤且同牌去重合并', () => {
    const wideCrops = buildOverlapCrops(2400, 1000);
    expect(wideCrops.length).toBe(4);
    expect(wideCrops[1].hasLeftSeam).toBe(false);
    expect(wideCrops[1].hasRightSeam).toBe(true);
    expect(wideCrops[2].hasLeftSeam).toBe(true);
    expect(wideCrops[2].hasRightSeam).toBe(true);

    const stdCrops = buildOverlapCrops(1600, 1000);
    expect(stdCrops.length).toBe(3);

    const cropRightSeam = wideCrops[1];
    const filtered = filterSeamBoxes(
      [
        // Cut right on the internal right seam -> must drop
        { x1: 990, y1: 100, x2: cropRightSeam.width - 2, y2: 300, confidence: 0.95, rawLabel: '1m', tile: '1m' },
        // Safely inside -> keep
        { x1: 400, y1: 100, x2: 480, y2: 300, confidence: 0.85, rawLabel: '2m', tile: '2m' },
      ],
      cropRightSeam
    );
    expect(filtered.map((b) => b.tile)).toEqual(['2m']);

    // Duplicate detection from full image vs high-res crop (including nested box) merges to 1
    const merged = mergeTileDetections([
      { x1: 100, y1: 100, x2: 180, y2: 240, confidence: 0.72, rawLabel: '3m', tile: '3m' },
      { x1: 104, y1: 105, x2: 176, y2: 235, confidence: 0.91, rawLabel: '3m', tile: '3m' },
      { x1: 210, y1: 100, x2: 290, y2: 240, confidence: 0.88, rawLabel: '4m', tile: '4m' },
    ]);
    expect(merged.length).toBe(2);
    expect(merged.map((b) => b.tile)).toEqual(['3m', '4m']);
    expect(merged[0].confidence).toBeCloseTo(0.91);
  });
});
