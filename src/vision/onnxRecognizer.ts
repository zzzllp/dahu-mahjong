import {
  buildOverlapCrops,
  computeLetterboxMeta,
  filterSeamBoxes,
  mergeTileDetections,
  postprocessYoloOutput,
  type CropRegion,
  type DetectionBox,
  type LabelSchema,
} from './yoloPostprocess';

export const DEFAULT_ONNX_MODEL_URL = './models/mahjong-yolo.onnx';
export const DEFAULT_ONNX_LABELS_URL = './models/labels.json';

type OrtModule = typeof import('onnxruntime-web');

let cachedOrt: OrtModule | null = null;
let cachedSessionKey: string | null = null;
let cachedSession: import('onnxruntime-web').InferenceSession | null = null;
let cachedDefaultLabels: string[] | null | undefined;

async function getOrt(): Promise<OrtModule> {
  if (!cachedOrt) {
    cachedOrt = await import('onnxruntime-web');
    // Force single-threaded WASM and self-hosted wasmPaths so mobile browsers work offline
    cachedOrt.env.wasm.numThreads = 1;
    cachedOrt.env.wasm.proxy = false;
    cachedOrt.env.wasm.wasmPaths = new URL('./ort/', window.location.href).href;
  }
  return cachedOrt;
}

async function loadDefaultLabels(): Promise<string[] | undefined> {
  if (cachedDefaultLabels !== undefined) {
    return cachedDefaultLabels ?? undefined;
  }
  try {
    const res = await fetch(DEFAULT_ONNX_LABELS_URL);
    if (!res.ok) {
      cachedDefaultLabels = null;
      return undefined;
    }
    const parsed = (await res.json()) as unknown;
    if (Array.isArray(parsed) && parsed.every((x) => typeof x === 'string')) {
      cachedDefaultLabels = parsed;
      return parsed;
    }
  } catch {
    // Fall back to configured schema order if labels.json is absent
  }
  cachedDefaultLabels = null;
  return undefined;
}

export async function checkDefaultModelAvailable(
  modelUrl = DEFAULT_ONNX_MODEL_URL
): Promise<boolean> {
  try {
    const res = await fetch(modelUrl, { method: 'HEAD' });
    const len = Number(res.headers.get('content-length') ?? '0');
    const ctype = res.headers.get('content-type') ?? '';
    // Avoid mistaking SPA HTML fallback for a valid .onnx binary
    return res.ok && !ctype.includes('text/html') && (len === 0 || len > 100_000);
  } catch {
    return false;
  }
}

async function getSession(
  modelSource: string | ArrayBuffer,
  cacheKey: string
): Promise<import('onnxruntime-web').InferenceSession> {
  if (cachedSession && cachedSessionKey === cacheKey) {
    return cachedSession;
  }
  const ort = await getOrt();
  const buffer =
    typeof modelSource === 'string'
      ? await (async () => {
          const res = await fetch(modelSource);
          if (!res.ok) {
            throw new Error(`本地模型加载失败（HTTP ${res.status}），请先放置或选择 .onnx 模型文件`);
          }
          const ctype = res.headers.get('content-type') ?? '';
          if (ctype.includes('text/html')) {
            throw new Error('未找到 /models/mahjong-yolo.onnx 模型文件，请先导入本地 .onnx 或切换云端视觉接口');
          }
          return res.arrayBuffer();
        })()
      : modelSource;

  cachedSession = await ort.InferenceSession.create(buffer, {
    executionProviders: ['wasm'],
  });
  cachedSessionKey = cacheKey;
  return cachedSession;
}

function loadImageElement(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('无法读取拍摄的图片'));
    };
    img.src = url;
  });
}

function preprocessToTensorData(
  img: HTMLImageElement,
  crop: CropRegion,
  inputSize = 640
): Float32Array {
  const meta = computeLetterboxMeta(crop.width, crop.height, inputSize);

  const canvas = document.createElement('canvas');
  canvas.width = inputSize;
  canvas.height = inputSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('浏览器不支持 Canvas 2D');

  ctx.fillStyle = '#727272';
  ctx.fillRect(0, 0, inputSize, inputSize);
  const drawW = crop.width * meta.scale;
  const drawH = crop.height * meta.scale;
  ctx.drawImage(
    img,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    meta.padX,
    meta.padY,
    drawW,
    drawH
  );

  const { data } = ctx.getImageData(0, 0, inputSize, inputSize);
  const planeSize = inputSize * inputSize;
  const floatData = new Float32Array(3 * planeSize);
  for (let i = 0; i < planeSize; i++) {
    const p = i * 4;
    floatData[i] = data[p] / 255;
    floatData[planeSize + i] = data[p + 1] / 255;
    floatData[planeSize * 2 + i] = data[p + 2] / 255;
  }

  return floatData;
}

export interface OnnxRecognizeOptions {
  modelSource?: string | ArrayBuffer;
  modelCacheKey?: string;
  confThreshold?: number;
  iouThreshold?: number;
  schema?: LabelSchema;
}

export async function recognizeWithOnnx(
  imageBlob: Blob,
  options: OnnxRecognizeOptions = {}
): Promise<{
  boxes: DetectionBox[];
  imageWidth: number;
  imageHeight: number;
  elapsedMs: number;
}> {
  const t0 = performance.now();
  const ort = await getOrt();
  const isDefaultModel = !options.modelSource;
  const [session, customLabels] = await Promise.all([
    getSession(
      options.modelSource ?? DEFAULT_ONNX_MODEL_URL,
      options.modelCacheKey ?? DEFAULT_ONNX_MODEL_URL
    ),
    isDefaultModel ? loadDefaultLabels() : Promise.resolve(undefined),
  ]);

  const img = await loadImageElement(imageBlob);
  const origWidth = img.naturalWidth || img.width;
  const origHeight = img.naturalHeight || img.height;
  const inputSize = 640;
  const inputName = session.inputNames[0] ?? 'images';
  const outputName = session.outputNames[0];
  const iouThreshold = options.iouThreshold ?? 0.45;

  const crops = buildOverlapCrops(origWidth, origHeight);
  const allBoxes: DetectionBox[] = [];

  for (const crop of crops) {
    const tensorData = preprocessToTensorData(img, crop, inputSize);
    const tensor = new ort.Tensor('float32', tensorData, [1, 3, inputSize, inputSize]);
    const outputs = await session.run({ [inputName]: tensor });
    const outputTensor = outputs[outputName];
    const rawData = outputTensor.data as Float32Array;
    const dims = outputTensor.dims as number[];

    const meta = computeLetterboxMeta(crop.width, crop.height, inputSize);
    const cropBoxes = postprocessYoloOutput(rawData, dims, meta, {
      confThreshold: options.confThreshold,
      iouThreshold,
      schema: options.schema,
      customLabels,
    });
    const cleanBoxes = filterSeamBoxes(cropBoxes, crop);
    for (const box of cleanBoxes) {
      allBoxes.push({
        ...box,
        x1: box.x1 + crop.x,
        y1: box.y1 + crop.y,
        x2: box.x2 + crop.x,
        y2: box.y2 + crop.y,
      });
    }
  }

  const boxes = mergeTileDetections(allBoxes, iouThreshold);

  return {
    boxes,
    imageWidth: origWidth,
    imageHeight: origHeight,
    elapsedMs: Math.round(performance.now() - t0),
  };
}
