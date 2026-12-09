import { describe, expect, it } from 'vitest';
import {
  computeLetterboxMeta,
  mapRawLabelToTile,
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
});
