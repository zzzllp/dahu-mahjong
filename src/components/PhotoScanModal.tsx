import { useEffect, useRef, useState } from 'react';
import { getTileLabel } from '../engine/tiles';
import type { Tile } from '../engine/types';
import { recognizeWithVisionApi, type VisionApiConfig } from '../vision/apiRecognizer';
import {
  checkDefaultModelAvailable,
  DEFAULT_ONNX_MODEL_URL,
  recognizeWithOnnx,
} from '../vision/onnxRecognizer';
import type { DetectionBox, LabelSchema } from '../vision/yoloPostprocess';
import { TileCard } from './TileCard';

interface PhotoScanModalProps {
  imageFile: File;
  schema: LabelSchema;
  confThreshold: number;
  apiConfig: VisionApiConfig;
  onApply: (tiles: Tile[], winTile?: Tile) => void;
  onClose: () => void;
}

export function PhotoScanModal({
  imageFile,
  schema,
  confThreshold,
  apiConfig,
  onApply,
  onClose,
}: PhotoScanModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [engine, setEngine] = useState<'onnx' | 'api'>('onnx');
  const [customModelBuffer, setCustomModelBuffer] = useState<ArrayBuffer | null>(null);
  const [customModelName, setCustomModelName] = useState<string>('');
  const [defaultModelReady, setDefaultModelReady] = useState<boolean | null>(null);
  const [status, setStatus] = useState<'idle' | 'running' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [boxes, setBoxes] = useState<DetectionBox[]>([]);
  const [recognizedTiles, setRecognizedTiles] = useState<Tile[]>([]);
  const [winTile, setWinTile] = useState<Tile | undefined>(undefined);
  const [elapsedMs, setElapsedMs] = useState<number>(0);

  useEffect(() => {
    let active = true;
    checkDefaultModelAvailable(DEFAULT_ONNX_MODEL_URL).then((ok) => {
      if (!active) return;
      setDefaultModelReady(ok);
      if (ok) {
        void runOnnx(undefined, undefined);
      } else if (apiConfig.apiKey.trim()) {
        setEngine('api');
        void runApi();
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageFile]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = URL.createObjectURL(imageFile);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, w, h);

      const lineW = Math.max(2, Math.round(w / 240));
      const fontSize = Math.max(14, Math.round(w / 42));
      ctx.lineWidth = lineW;
      ctx.font = `bold ${fontSize}px sans-serif`;

      for (const box of boxes) {
        ctx.strokeStyle = '#facc15';
        ctx.strokeRect(box.x1, box.y1, box.x2 - box.x1, box.y2 - box.y1);
        const label = `${getTileLabel(box.tile)} ${Math.round(box.confidence * 100)}%`;
        const tw = ctx.measureText(label).width + 8;
        const ty = Math.max(fontSize + 4, box.y1);
        ctx.fillStyle = 'rgba(13, 41, 30, 0.88)';
        ctx.fillRect(box.x1, ty - fontSize - 4, tw, fontSize + 6);
        ctx.fillStyle = '#fde047';
        ctx.fillText(label, box.x1 + 4, ty - 4);
      }
    };
    img.src = url;
  }, [imageFile, boxes]);

  async function runOnnx(buffer?: ArrayBuffer, name?: string) {
    setStatus('running');
    setErrorMsg('');
    try {
      const result = await recognizeWithOnnx(imageFile, {
        modelSource: buffer ?? customModelBuffer ?? DEFAULT_ONNX_MODEL_URL,
        modelCacheKey: name ?? (customModelName || DEFAULT_ONNX_MODEL_URL),
        confThreshold,
        schema,
      });
      setBoxes(result.boxes);
      setRecognizedTiles(result.boxes.map((b) => b.tile));
      setWinTile(undefined);
      setElapsedMs(result.elapsedMs);
      setStatus('done');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : '本地模型识牌失败');
    }
  }

  async function runApi() {
    setStatus('running');
    setErrorMsg('');
    setBoxes([]);
    try {
      const result = await recognizeWithVisionApi(imageFile, apiConfig);
      setRecognizedTiles(result.tiles);
      setWinTile(result.winTile);
      setElapsedMs(result.elapsedMs);
      setStatus('done');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : '视觉 API 识牌失败');
    }
  }

  const handleModelFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    setCustomModelBuffer(buf);
    setCustomModelName(file.name);
    setEngine('onnx');
    await runOnnx(buf, file.name);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-sheet">
        <div className="modal-header">
          <h3>拍照识牌预览</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="engine-switch">
          <button
            type="button"
            className={`seg-btn ${engine === 'onnx' ? 'active' : ''}`}
            onClick={() => {
              setEngine('onnx');
              if (defaultModelReady || customModelBuffer) void runOnnx();
            }}
          >
            📱 手机本地 ONNX
          </button>
          <button
            type="button"
            className={`seg-btn ${engine === 'api' ? 'active' : ''}`}
            onClick={() => {
              setEngine('api');
              void runApi();
            }}
          >
            ☁️ 云端视觉 API
          </button>
        </div>

        <div className="preview-canvas-wrap">
          <canvas ref={canvasRef} className="preview-canvas" />
        </div>

        {engine === 'onnx' && defaultModelReady === false && !customModelBuffer ? (
          <div className="notice-box">
            <p>
              当前未检测到预置端侧模型 <code>public/models/mahjong-yolo.onnx</code>。
            </p>
            <p>
              你可以直接选择手机上的 <code>.onnx</code> 模型文件离线识牌（项目内含{' '}
              <code>scripts/export_onnx.py</code> 可一键导出），或切到「云端视觉 API」。
            </p>
            <label className="secondary-btn file-label">
              导入本地 .onnx 模型
              <input type="file" accept=".onnx" hidden onChange={handleModelFilePick} />
            </label>
          </div>
        ) : null}

        {status === 'running' ? (
          <div className="status-banner">
            {engine === 'onnx'
              ? '正在用手机本地高清分块识牌（首次需加载 yolo11s 模型与引擎，之后可离线秒开）…'
              : '正在调用云端视觉接口识牌，请稍候…'}
          </div>
        ) : null}

        {status === 'error' ? (
          <div className="error-banner">
            <span>{errorMsg}</span>
            {engine === 'onnx' ? (
              <label className="mini-btn file-label">
                选 .onnx
                <input type="file" accept=".onnx" hidden onChange={handleModelFilePick} />
              </label>
            ) : null}
          </div>
        ) : null}

        {status === 'done' ? (
          <div className="scan-result-section">
            <div className="scan-meta">
              <span>
                识别到 <strong>{recognizedTiles.length}</strong> 张牌（耗时 {elapsedMs} ms）
              </span>
              {recognizedTiles.length > 0 ? (
                <span className="hint-text">点下方牌面可删改</span>
              ) : null}
            </div>
            <div className="tile-strip">
              {recognizedTiles.map((t, idx) => (
                <TileCard
                  key={`${t}-${idx}`}
                  tile={t}
                  size="sm"
                  isWinTile={winTile === t && idx === recognizedTiles.lastIndexOf(t)}
                  onClick={() => {
                    setRecognizedTiles((prev) => prev.filter((_, i) => i !== idx));
                  }}
                />
              ))}
            </div>
          </div>
        ) : null}

        <div className="modal-actions">
          <button type="button" className="secondary-btn" onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            className="primary-btn"
            disabled={recognizedTiles.length === 0}
            onClick={() => {
              onApply(recognizedTiles, winTile);
              onClose();
            }}
          >
            应用到手牌（{recognizedTiles.length}张）
          </button>
        </div>
      </div>
    </div>
  );
}
