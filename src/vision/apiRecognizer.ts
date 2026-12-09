import { ALL_TILES } from '../engine/tiles';
import type { Tile } from '../engine/types';

export interface VisionApiConfig {
  endpoint: string;
  apiKey: string;
  model: string;
}

export const VISION_API_PRESETS: Array<{ label: string; endpoint: string; model: string }> = [
  {
    label: '通义千问 VL (DashScope)',
    endpoint: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    model: 'qwen-vl-plus',
  },
  {
    label: '豆包视觉 (火山方舟)',
    endpoint: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions',
    model: 'doubao-1.5-vision-pro-32k',
  },
  {
    label: 'OpenAI / 通用兼容',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o-mini',
  },
];

const VALID_TILE_SET = new Set<string>(ALL_TILES);

function blobToCompressedDataUrl(blob: Blob, maxSide = 1280): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const scale = Math.min(1, maxSide / Math.max(w, h));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('无法创建图片画布'));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('图片读取失败'));
    };
    img.src = url;
  });
}

const SYSTEM_PROMPT = `你是麻将牌面识别器。请只识别图中的麻将牌面，不要计算番数。
牌编码规则（必须严格使用以下编码）：
- 万子：1m 2m 3m 4m 5m 6m 7m 8m 9m
- 筒子：1p 2p 3p 4p 5p 6p 7p 8p 9p
- 条子：1s 2s 3s 4s 5s 6s 7s 8s 9s
- 字牌：E(东) S(南) W(西) N(北) C(红中) F(发财) B(白板)
请仅返回 JSON，格式为：
{"tiles":["1m","2m",...],"winTile":"7m"}
其中 winTile 可选（若图中有明显单独分开/金边/最后摸的牌则填，不确定可省略）。`;

export async function recognizeWithVisionApi(
  imageBlob: Blob,
  config: VisionApiConfig
): Promise<{ tiles: Tile[]; winTile?: Tile; elapsedMs: number }> {
  if (!config.endpoint.trim() || !config.apiKey.trim() || !config.model.trim()) {
    throw new Error('请先在设置中填写视觉 API 地址、Key 与模型名');
  }

  const t0 = performance.now();
  const dataUrl = await blobToCompressedDataUrl(imageBlob);

  const res = await fetch(config.endpoint.trim(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: config.model.trim(),
      temperature: 0,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            { type: 'text', text: '请按从左到右顺序识别图中所有摊开的麻将牌，只输出 JSON。' },
            { type: 'image_url', image_url: { url: dataUrl } },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`视觉 API 请求失败 (${res.status}): ${errText.slice(0, 120)}`);
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = json.choices?.[0]?.message?.content ?? '';
  const match = content.match(/\{[\s\S]*\}/);
  if (!match) {
    throw new Error('模型未返回有效 JSON 牌面结果');
  }

  const parsed = JSON.parse(match[0]) as { tiles?: unknown; winTile?: unknown };
  const rawTiles = Array.isArray(parsed.tiles) ? parsed.tiles : [];
  const tiles = rawTiles.filter(
    (t): t is Tile => typeof t === 'string' && VALID_TILE_SET.has(t)
  );
  const winTile =
    typeof parsed.winTile === 'string' && VALID_TILE_SET.has(parsed.winTile)
      ? (parsed.winTile as Tile)
      : undefined;

  return {
    tiles,
    winTile,
    elapsedMs: Math.round(performance.now() - t0),
  };
}
