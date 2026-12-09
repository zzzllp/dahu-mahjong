import type { Tile } from '../engine/types';

export interface DetectionBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  confidence: number;
  rawLabel: string;
  tile: Tile;
}

export type LabelSchema = 'nikmomo_34_lex' | 'nikmomo_38' | 'standard_34';

/**
 * Lexicographical 34-class order observed in nikmomo/Mahjong-YOLO v2 validation logs.
 */
export const NIKMOMO_34_LEX_LABELS: readonly string[] = [
  '1m', '1p', '1s', '1z',
  '2m', '2p', '2s', '2z',
  '3m', '3p', '3s', '3z',
  '4m', '4p', '4s', '4z',
  '5m', '5p', '5s', '5z',
  '6m', '6p', '6s', '6z',
  '7m', '7p', '7s', '7z',
  '8m', '8p', '8s',
  '9m', '9p', '9s',
];

export const NIKMOMO_38_LABELS: readonly string[] = [
  '1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m', '0m',
  '1p', '2p', '3p', '4p', '5p', '6p', '7p', '8p', '9p', '0p',
  '1s', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s', '0s',
  '1z', '2z', '3z', '4z', '5z', '6z', '7z',
  'UNKNOWN',
];

export const STANDARD_34_LABELS: readonly string[] = [
  '1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m',
  '1p', '2p', '3p', '4p', '5p', '6p', '7p', '8p', '9p',
  '1s', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s',
  '1z', '2z', '3z', '4z', '5z', '6z', '7z',
];

// Riichi / Japanese YOLO labels use 5z=White(白), 6z=Green(发), 7z=Red(中).
const RAW_TO_TILE: Record<string, Tile> = {
  '0m': '5m', '1m': '1m', '2m': '2m', '3m': '3m', '4m': '4m', '5m': '5m', '6m': '6m', '7m': '7m', '8m': '8m', '9m': '9m',
  '0p': '5p', '1p': '1p', '2p': '2p', '3p': '3p', '4p': '4p', '5p': '5p', '6p': '6p', '7p': '7p', '8p': '8p', '9p': '9p',
  '0s': '5s', '1s': '1s', '2s': '2s', '3s': '3s', '4s': '4s', '5s': '5s', '6s': '6s', '7s': '7s', '8s': '8s', '9s': '9s',
  '1z': 'E', '2z': 'S', '3z': 'W', '4z': 'N',
  '5z': 'B', '6z': 'F', '7z': 'C',
  E: 'E', S: 'S', W: 'W', N: 'N', C: 'C', F: 'F', B: 'B',
  east: 'E', south: 'S', west: 'W', north: 'N',
  white: 'B', green: 'F', red: 'C',
};

export function mapRawLabelToTile(raw: string): Tile | null {
  const key = raw.trim();
  if (key === 'UNKNOWN' || key === 'unknown') return null;
  return RAW_TO_TILE[key] ?? RAW_TO_TILE[key.toLowerCase()] ?? null;
}

export function getLabelsForSchema(numClasses: number, schema?: LabelSchema): readonly string[] {
  if (schema === 'nikmomo_38' || (!schema && numClasses === 38)) return NIKMOMO_38_LABELS;
  if (schema === 'standard_34') return STANDARD_34_LABELS;
  return NIKMOMO_34_LEX_LABELS;
}

export interface LetterboxMeta {
  scale: number;
  padX: number;
  padY: number;
  origWidth: number;
  origHeight: number;
  inputSize: number;
}

export function computeLetterboxMeta(
  origWidth: number,
  origHeight: number,
  inputSize = 640
): LetterboxMeta {
  const scale = Math.min(inputSize / origWidth, inputSize / origHeight);
  const newW = origWidth * scale;
  const newH = origHeight * scale;
  return {
    scale,
    padX: (inputSize - newW) / 2,
    padY: (inputSize - newH) / 2,
    origWidth,
    origHeight,
    inputSize,
  };
}

function boxMetrics(a: DetectionBox, b: DetectionBox): {
  iou: number;
  containment: number;
} {
  const xx1 = Math.max(a.x1, b.x1);
  const yy1 = Math.max(a.y1, b.y1);
  const xx2 = Math.min(a.x2, b.x2);
  const yy2 = Math.min(a.y2, b.y2);
  const inter = Math.max(0, xx2 - xx1) * Math.max(0, yy2 - yy1);
  if (inter <= 0) return { iou: 0, containment: 0 };
  const areaA = Math.max(0, a.x2 - a.x1) * Math.max(0, a.y2 - a.y1);
  const areaB = Math.max(0, b.x2 - b.x1) * Math.max(0, b.y2 - b.y1);
  const minArea = Math.min(areaA, areaB);
  return {
    iou: inter / (areaA + areaB - inter),
    containment: minArea > 0 ? inter / minArea : 0,
  };
}

export interface CropRegion {
  x: number;
  y: number;
  width: number;
  height: number;
  hasLeftSeam: boolean;
  hasRightSeam: boolean;
  hasTopSeam: boolean;
  hasBottomSeam: boolean;
}

/**
 * Generate full-image plus overlapping high-resolution crops so narrow tiles
 * in a full-width hand still have high pixel resolution without losing cut tiles.
 */
export function buildOverlapCrops(origWidth: number, origHeight: number): CropRegion[] {
  const crops: CropRegion[] = [
    {
      x: 0,
      y: 0,
      width: origWidth,
      height: origHeight,
      hasLeftSeam: false,
      hasRightSeam: false,
      hasTopSeam: false,
      hasBottomSeam: false,
    },
  ];

  if (origWidth >= origHeight * 2.1) {
    const slices: Array<[number, number, boolean, boolean]> = [
      [0, 0.44, false, true],
      [0.28, 0.72, true, true],
      [0.56, 1.0, true, false],
    ];
    for (const [s, e, hasLeftSeam, hasRightSeam] of slices) {
      const x = Math.round(origWidth * s);
      const x2 = Math.round(origWidth * e);
      crops.push({
        x,
        y: 0,
        width: x2 - x,
        height: origHeight,
        hasLeftSeam,
        hasRightSeam,
        hasTopSeam: false,
        hasBottomSeam: false,
      });
    }
  } else if (origWidth >= origHeight * 1.15) {
    const slices: Array<[number, number, boolean, boolean]> = [
      [0, 0.6, false, true],
      [0.4, 1.0, true, false],
    ];
    for (const [s, e, hasLeftSeam, hasRightSeam] of slices) {
      const x = Math.round(origWidth * s);
      const x2 = Math.round(origWidth * e);
      crops.push({
        x,
        y: 0,
        width: x2 - x,
        height: origHeight,
        hasLeftSeam,
        hasRightSeam,
        hasTopSeam: false,
        hasBottomSeam: false,
      });
    }
  } else if (origHeight > origWidth * 1.15) {
    const slices: Array<[number, number, boolean, boolean]> = [
      [0, 0.6, false, true],
      [0.4, 1.0, true, false],
    ];
    for (const [s, e, hasTopSeam, hasBottomSeam] of slices) {
      const y = Math.round(origHeight * s);
      const y2 = Math.round(origHeight * e);
      crops.push({
        x: 0,
        y,
        width: origWidth,
        height: y2 - y,
        hasLeftSeam: false,
        hasRightSeam: false,
        hasTopSeam,
        hasBottomSeam,
      });
    }
  }

  return crops;
}

/**
 * Drop partial detections touching an internal crop cut seam; the overlapping
 * neighboring crop captures those tiles completely away from the seam.
 */
export function filterSeamBoxes(
  boxes: DetectionBox[],
  crop: CropRegion
): DetectionBox[] {
  const margin = Math.max(4, Math.min(crop.width, crop.height) * 0.015);
  return boxes.filter((b) => {
    if (crop.hasLeftSeam && b.x1 <= margin) return false;
    if (crop.hasRightSeam && b.x2 >= crop.width - margin) return false;
    if (crop.hasTopSeam && b.y1 <= margin) return false;
    if (crop.hasBottomSeam && b.y2 >= crop.height - margin) return false;
    return true;
  });
}

export function mergeTileDetections(
  detections: DetectionBox[],
  iouThreshold = 0.45
): DetectionBox[] {
  const sortedByConf = [...detections].sort((a, b) => b.confidence - a.confidence);
  const kept: DetectionBox[] = [];
  for (const cand of sortedByConf) {
    const overlaps = kept.some((k) => {
      const m = boxMetrics(cand, k);
      return m.iou >= iouThreshold || m.containment >= 0.75;
    });
    if (!overlaps) {
      kept.push(cand);
    }
  }

  // Sort top-to-bottom rows then left-to-right so melds/hands read naturally
  kept.sort((a, b) => {
    const cyA = (a.y1 + a.y2) / 2;
    const cyB = (b.y1 + b.y2) / 2;
    const avgH = (a.y2 - a.y1 + (b.y2 - b.y1)) / 2;
    if (Math.abs(cyA - cyB) > avgH * 0.6) {
      return cyA - cyB;
    }
    return (a.x1 + a.x2) / 2 - (b.x1 + b.x2) / 2;
  });

  return kept;
}

export interface PostprocessOptions {
  confThreshold?: number;
  iouThreshold?: number;
  schema?: LabelSchema;
  customLabels?: readonly string[];
}

/**
 * Decode Ultralytics YOLOv8/v11 ONNX output tensor (`[1, 4+C, N]` or `[1, N, 4+C]`)
 * and map detections back to original image coordinates.
 */
export function postprocessYoloOutput(
  data: Float32Array,
  dims: readonly number[],
  meta: LetterboxMeta,
  options: PostprocessOptions = {}
): DetectionBox[] {
  const confThreshold = options.confThreshold ?? 0.28;
  const iouThreshold = options.iouThreshold ?? 0.45;

  if (dims.length !== 3 || dims[0] !== 1) {
    throw new Error(`不支持的 YOLO 输出维度: [${dims.join(', ')}]`);
  }

  const d1 = dims[1];
  const d2 = dims[2];
  // Ultralytics default is [1, 4+C, 8400]; transposed export is [1, 8400, 4+C]
  const customCh = options.customLabels?.length ? 4 + options.customLabels.length : -1;
  const isKnownChannels = (n: number) => n === 38 || n === 42 || n === customCh;
  const channelsFirst = isKnownChannels(d1)
    ? true
    : isKnownChannels(d2)
      ? false
      : d1 < d2;
  const numChannels = channelsFirst ? d1 : d2;
  const numAnchors = channelsFirst ? d2 : d1;
  const numClasses = numChannels - 4;
  if (numClasses <= 0) {
    throw new Error(`异常通道数: ${numChannels}`);
  }

  const labels =
    options.customLabels && options.customLabels.length > 0
      ? options.customLabels
      : getLabelsForSchema(numClasses, options.schema);
  const readVal = (ch: number, idx: number) =>
    channelsFirst ? data[ch * numAnchors + idx] : data[idx * numChannels + ch];

  const rawBoxes: DetectionBox[] = [];
  for (let i = 0; i < numAnchors; i++) {
    let bestClass = -1;
    let bestScore = confThreshold;
    for (let c = 0; c < numClasses; c++) {
      const score = readVal(4 + c, i);
      if (score > bestScore) {
        bestScore = score;
        bestClass = c;
      }
    }
    if (bestClass < 0) continue;

    const rawLabel = labels[bestClass] ?? 'UNKNOWN';
    const tile = mapRawLabelToTile(rawLabel);
    if (!tile) continue;

    const cx = readVal(0, i);
    const cy = readVal(1, i);
    const w = readVal(2, i);
    const h = readVal(3, i);

    const x1 = Math.max(0, (cx - w / 2 - meta.padX) / meta.scale);
    const y1 = Math.max(0, (cy - h / 2 - meta.padY) / meta.scale);
    const x2 = Math.min(meta.origWidth, (cx + w / 2 - meta.padX) / meta.scale);
    const y2 = Math.min(meta.origHeight, (cy + h / 2 - meta.padY) / meta.scale);

    if (x2 <= x1 || y2 <= y1) continue;
    rawBoxes.push({ x1, y1, x2, y2, confidence: bestScore, rawLabel, tile });
  }

  return mergeTileDetections(rawBoxes, iouThreshold);
}
