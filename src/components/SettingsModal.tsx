import type { RuleOptions } from '../engine/types';
import { VISION_API_PRESETS, type VisionApiConfig } from '../vision/apiRecognizer';
import type { LabelSchema } from '../vision/yoloPostprocess';

interface SettingsModalProps {
  options: RuleOptions;
  onChangeOptions: (next: RuleOptions) => void;
  schema: LabelSchema;
  onChangeSchema: (next: LabelSchema) => void;
  confThreshold: number;
  onChangeConf: (next: number) => void;
  apiConfig: VisionApiConfig;
  onChangeApiConfig: (next: VisionApiConfig) => void;
  onClose: () => void;
}

export function SettingsModal({
  options,
  onChangeOptions,
  schema,
  onChangeSchema,
  confThreshold,
  onChangeConf,
  apiConfig,
  onChangeApiConfig,
  onClose,
}: SettingsModalProps) {
  const toggleOpt = (key: keyof RuleOptions) => {
    onChangeOptions({ ...options, [key]: !options[key] });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-sheet">
        <div className="modal-header">
          <h3>规则与识牌设置</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <section className="settings-group">
          <h4>开局可选规则（2026-12-09 标准）</h4>
          <label className="toggle-row">
            <div>
              <strong>十二张落地包三家</strong>
              <small>默认开 · 落地3组后再点第4组，自摸且 ≥6 番由点者包三家</small>
            </div>
            <input
              type="checkbox"
              checked={options.twelveMeldBao}
              onChange={() => toggleOpt('twelveMeldBao')}
            />
          </label>
          <label className="toggle-row">
            <div>
              <strong>杠开 +1 番</strong>
              <small>默认开 · 杠后补牌自摸加 1 番</small>
            </div>
            <input
              type="checkbox"
              checked={options.gangKaiBonus}
              onChange={() => toggleOpt('gangKaiBonus')}
            />
          </label>
          <label className="toggle-row">
            <div>
              <strong>门清 +1 番</strong>
              <small>默认关 · 无吃/碰/明补杠（七对/十三幺/四暗刻/九莲不另加）</small>
            </div>
            <input
              type="checkbox"
              checked={options.menQingBonus}
              onChange={() => toggleOpt('menQingBonus')}
            />
          </label>
          <label className="toggle-row">
            <div>
              <strong>海捞 +1 番</strong>
              <small>默认关 · 摸最后一张自摸或胡最后一张打出的牌</small>
            </div>
            <input
              type="checkbox"
              checked={options.haiLaoBonus}
              onChange={() => toggleOpt('haiLaoBonus')}
            />
          </label>
          <label className="toggle-row">
            <div>
              <strong>允许自摸鸡胡（1 番）</strong>
              <small>默认关 · 开启后未满 3 番仅可自摸，固定 1 番且不叠倍数</small>
            </div>
            <input
              type="checkbox"
              checked={options.allowJiHu}
              onChange={() => toggleOpt('allowJiHu')}
            />
          </label>
        </section>

        <section className="settings-group">
          <h4>手机端侧 ONNX 识牌</h4>
          <label className="field-row">
            <span>模型标签顺序</span>
            <select
              value={schema}
              onChange={(e) => onChangeSchema(e.target.value as LabelSchema)}
            >
              <option value="nikmomo_34_lex">Mahjong-YOLO v2 (34类字典序)</option>
              <option value="nikmomo_38">Mahjong-YOLO (38类含红五)</option>
              <option value="standard_34">标准顺序 (1-9万筒条+1-7字)</option>
            </select>
          </label>
          <label className="field-row">
            <span>置信度阈值 ({Math.round(confThreshold * 100)}%)</span>
            <input
              type="range"
              min="0.2"
              max="0.7"
              step="0.05"
              value={confThreshold}
              onChange={(e) => onChangeConf(Number(e.target.value))}
            />
          </label>
        </section>

        <section className="settings-group">
          <h4>可选：云端视觉 API（仅存本机浏览器）</h4>
          <div className="preset-chips">
            {VISION_API_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                className="chip-btn"
                onClick={() =>
                  onChangeApiConfig({ ...apiConfig, endpoint: p.endpoint, model: p.model })
                }
              >
                {p.label}
              </button>
            ))}
          </div>
          <label className="field-col">
            <span>接口地址 (OpenAI Chat Completions 兼容)</span>
            <input
              type="url"
              value={apiConfig.endpoint}
              placeholder="https://..."
              onChange={(e) =>
                onChangeApiConfig({ ...apiConfig, endpoint: e.target.value })
              }
            />
          </label>
          <label className="field-col">
            <span>模型名称</span>
            <input
              type="text"
              value={apiConfig.model}
              placeholder="qwen-vl-plus"
              onChange={(e) => onChangeApiConfig({ ...apiConfig, model: e.target.value })}
            />
          </label>
          <label className="field-col">
            <span>API Key</span>
            <input
              type="password"
              value={apiConfig.apiKey}
              placeholder="sk-..."
              onChange={(e) =>
                onChangeApiConfig({ ...apiConfig, apiKey: e.target.value })
              }
            />
          </label>
        </section>

        <div className="modal-actions">
          <button type="button" className="primary-btn" onClick={onClose}>
            保存并返回
          </button>
        </div>
      </div>
    </div>
  );
}
