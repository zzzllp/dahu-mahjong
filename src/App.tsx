import { useEffect, useMemo, useState } from 'react';
import { PhotoScanModal } from './components/PhotoScanModal';
import { SettingsModal } from './components/SettingsModal';
import { TileCard } from './components/TileCard';
import { evaluateMaTiles, SEAT_META, SEAT_ORDER } from './engine/ma';
import { HAND_PRESETS } from './engine/presets';
import {
  DEFAULT_RULE_OPTIONS,
  DEFAULT_WIN_CONTEXT,
  scoreHand,
} from './engine/scorer';
import {
  ALL_TILES,
  countTiles,
  getTileLabel,
  getTileRank,
  getTileSuit,
  makeSuitTile,
  sortTiles,
} from './engine/tiles';
import type {
  Meld,
  MeldType,
  RuleOptions,
  SeatRelation,
  Tile,
  WinContext,
} from './engine/types';
import type { VisionApiConfig } from './vision/apiRecognizer';
import type { LabelSchema } from './vision/yoloPostprocess';

const STORAGE_SETTINGS_KEY = 'dahu_mahjong_settings_v1';

interface PersistedSettings {
  options: RuleOptions;
  schema: LabelSchema;
  confThreshold: number;
  apiConfig: VisionApiConfig;
}

function loadSettings(): PersistedSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedSettings>;
      return {
        options: { ...DEFAULT_RULE_OPTIONS, ...(parsed.options ?? {}) },
        schema: parsed.schema ?? 'nikmomo_34_lex',
        confThreshold: parsed.confThreshold ?? 0.28,
        apiConfig: {
          endpoint: parsed.apiConfig?.endpoint ?? '',
          apiKey: parsed.apiConfig?.apiKey ?? '',
          model: parsed.apiConfig?.model ?? '',
        },
      };
    }
  } catch {
    // Ignore corrupted storage and fall back to defaults
  }
  return {
    options: { ...DEFAULT_RULE_OPTIONS },
    schema: 'nikmomo_34_lex',
    confThreshold: 0.28,
    apiConfig: { endpoint: '', apiKey: '', model: '' },
  };
}

const MELD_LABELS: Record<MeldType, string> = {
  chi: '吃',
  pon: '碰',
  ming_gang: '明杠',
  bu_gang: '补杠',
  an_gang: '暗杠',
};

export function App() {
  const initialPreset = HAND_PRESETS[0];
  const [settings, setSettings] = useState<PersistedSettings>(loadSettings);
  const [concealed, setConcealed] = useState<Tile[]>(initialPreset.concealed);
  const [melds, setMelds] = useState<Meld[]>(initialPreset.melds);
  const [context, setContext] = useState<WinContext>({
    ...DEFAULT_WIN_CONTEXT,
    winType: initialPreset.winType ?? 'zimo',
    winTile: initialPreset.winTile,
    maCount: initialPreset.maCount ?? 0,
    basePoints: initialPreset.basePoints ?? 2,
    pointValue: initialPreset.pointValue ?? 2,
  });

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [scanFile, setScanFile] = useState<File | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showMaGuide, setShowMaGuide] = useState(false);
  const [winnerSeat, setWinnerSeat] = useState<SeatRelation>('dealer');
  const [dealerStreak, setDealerStreak] = useState<number>(0);
  const [maTiles, setMaTiles] = useState<Tile[]>([]);
  const [keyboardTarget, setKeyboardTarget] = useState<'hand' | 'ma'>('hand');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
  }, [settings]);

  const maEval = useMemo(
    () => evaluateMaTiles(maTiles, winnerSeat, dealerStreak),
    [maTiles, winnerSeat, dealerStreak]
  );

  const effectiveMaCount = maTiles.length > 0 ? maEval.hitCount : context.maCount;

  const result = useMemo(
    () =>
      scoreHand({
        concealed,
        melds,
        context: {
          ...context,
          winnerSeat,
          dealerStreak,
          maCount: effectiveMaCount,
        },
        options: settings.options,
      }),
    [concealed, melds, context, winnerSeat, dealerStreak, effectiveMaCount, settings.options]
  );

  const usedCounts = useMemo(
    () => countTiles([...concealed, ...melds.flatMap((m) => m.tiles), ...maTiles]),
    [concealed, melds, maTiles]
  );

  const maxConcealed = (4 - melds.length) * 3 + 2;

  const applyPreset = (presetId: string) => {
    const preset = HAND_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setConcealed([...preset.concealed]);
    setMelds(preset.melds.map((m) => ({ ...m, tiles: [...m.tiles] })));
    setMaTiles([]);
    setKeyboardTarget('hand');
    setContext((prev) => ({
      ...DEFAULT_WIN_CONTEXT,
      basePoints: preset.basePoints ?? prev.basePoints,
      pointValue: preset.pointValue ?? prev.pointValue,
      maCount: preset.maCount ?? 0,
      winType: preset.winType ?? 'zimo',
      winTile: preset.winTile,
    }));
    setSelectedIndex(null);
  };

  const handleTileKeyboardClick = (tile: Tile) => {
    const used = usedCounts.get(tile) ?? 0;
    if (used >= 4) return;
    if (keyboardTarget === 'ma') {
      if (maTiles.length >= maEval.drawCount) return;
      setMaTiles((prev) => [...prev, tile]);
      return;
    }
    if (concealed.length >= maxConcealed) return;
    setConcealed((prev) => sortTiles([...prev, tile]));
  };

  const removeSelectedTile = () => {
    if (selectedIndex === null) return;
    setConcealed((prev) => prev.filter((_, i) => i !== selectedIndex));
    setSelectedIndex(null);
  };

  const setSelectedAsWinTile = () => {
    if (selectedIndex === null) return;
    const tile = concealed[selectedIndex];
    if (!tile) return;
    setContext((prev) => ({ ...prev, winTile: tile }));
  };

  const moveSelectedToMeld = (meldType: MeldType) => {
    if (selectedIndex === null || melds.length >= 4) return;
    const tile = concealed[selectedIndex];
    if (!tile) return;

    if (meldType === 'chi') {
      const suit = getTileSuit(tile);
      const rank = getTileRank(tile);
      if (suit === 'z' || rank > 7) return;
      const t2 = makeSuitTile(suit, rank + 1);
      const t3 = makeSuitTile(suit, rank + 2);
      const idx1 = concealed.indexOf(tile);
      const idx2 = concealed.indexOf(t2);
      const idx3 = concealed.indexOf(t3);
      if (idx1 < 0 || idx2 < 0 || idx3 < 0) return;
      const drop = new Set([idx1, idx2, idx3]);
      setConcealed((prev) => prev.filter((_, i) => !drop.has(i)));
      setMelds((prev) => [...prev, { type: 'chi', tiles: [tile, t2, t3] }]);
      setSelectedIndex(null);
      return;
    }

    const needed = meldType === 'pon' ? 3 : 4;
    const matchingIndices: number[] = [];
    concealed.forEach((t, idx) => {
      if (t === tile && matchingIndices.length < needed) matchingIndices.push(idx);
    });
    if (matchingIndices.length < needed) return;
    const drop = new Set(matchingIndices);
    setConcealed((prev) => prev.filter((_, i) => !drop.has(i)));
    setMelds((prev) => [
      ...prev,
      { type: meldType, tiles: Array(needed).fill(tile) as Tile[] },
    ]);
    setSelectedIndex(null);
  };

  const selectedTile = selectedIndex !== null ? concealed[selectedIndex] : undefined;
  const selectedTileCountInHand = selectedTile
    ? concealed.filter((t) => t === selectedTile).length
    : 0;
  const canChiSelected = (() => {
    if (!selectedTile || melds.length >= 4) return false;
    const s = getTileSuit(selectedTile);
    const r = getTileRank(selectedTile);
    if (s === 'z' || r > 7) return false;
    return (
      concealed.includes(makeSuitTile(s, r + 1)) &&
      concealed.includes(makeSuitTile(s, r + 2))
    );
  })();

  const wanTiles = ALL_TILES.slice(0, 9);
  const pinTiles = ALL_TILES.slice(9, 18);
  const tiaoTiles = ALL_TILES.slice(18, 27);
  const honorTiles = ALL_TILES.slice(27, 34);

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand-title">
          <h1>大胡算番器</h1>
          <span>2026-12-09 标准 · 3番起胡 · 不封顶</span>
        </div>
        <div className="top-actions">
          <label className="camera-cta">
            📷 拍照识牌
            <input
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setScanFile(file);
                e.target.value = '';
              }}
            />
          </label>
          <select
            className="preset-select"
            aria-label="示例牌型"
            defaultValue={initialPreset.id}
            onChange={(e) => applyPreset(e.target.value)}
          >
            {HAND_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="icon-btn"
            aria-label="规则与设置"
            onClick={() => setShowSettings(true)}
          >
            ⚙️
          </button>
        </div>
      </header>

      <section
        className={`result-card ${!result.isValidInput || !result.canHu ? 'is-invalid' : ''}`}
      >
        <div className="result-head">
          <div>
            {!result.isValidInput ? (
              <span className="status-pill bad">牌数待补全</span>
            ) : result.canHu ? (
              <span className="status-pill ok">
                可胡 · {result.totalFan} 番{result.isJiHu ? ' (鸡胡)' : ''}
              </span>
            ) : result.totalFan > 0 ? (
              <span className="status-pill warn">
                未满3番 ({result.totalFan}番)
              </span>
            ) : (
              <span className="status-pill bad">未成胡</span>
            )}
          </div>
          <div className="money-hero">
            <div className="big-num">
              {result.finalPoints} 点 / {result.finalMoney} 元
            </div>
            <div className="sub-num">
              {result.canHu
                ? `${SEAT_META[winnerSeat].fromWinnerLabel}${
                    winnerSeat === 'dealer' && dealerStreak > 0
                      ? `(连${dealerStreak}庄·${maEval.drawCount}马)`
                      : ''
                  } · ${context.basePoints}底 × ${result.totalFan}番 × (${effectiveMaCount}码+1)`
                : '满3番起胡（或开自摸鸡胡）'}
            </div>
          </div>
        </div>

        <div className="settlement-line">{result.settlement.summary}</div>

        {result.fans.length > 0 ? (
          <div className="fan-pills">
            {result.fans.map((f) => (
              <span key={f.id} className="fan-pill">
                {f.name} +{f.fan}番{f.note ? `（${f.note}）` : ''}
              </span>
            ))}
          </div>
        ) : null}

        {result.excludedFans.length > 0 ? (
          <details className="excluded-details">
            <summary>已按叠加规则剔除 {result.excludedFans.length} 项不叠番型</summary>
            <ul className="excluded-list">
              {result.excludedFans.map((ex) => (
                <li key={ex.id}>
                  {ex.name}（{ex.fan}番）：{ex.reason}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>

      <section className="panel">
        <div className="panel-head">
          <span>
            手牌 {concealed.length}/{maxConcealed} 张 · 副露 {melds.length} 组
          </span>
          <div>
            <button
              type="button"
              className="mini-btn"
              onClick={() => setConcealed((prev) => sortTiles(prev))}
            >
              理牌
            </button>{' '}
            <button
              type="button"
              className="mini-btn danger"
              onClick={() => {
                setConcealed([]);
                setMelds([]);
                setMaTiles([]);
                setSelectedIndex(null);
                setContext((prev) => ({ ...prev, winTile: undefined }));
              }}
            >
              清空
            </button>
          </div>
        </div>

        {melds.length > 0 ? (
          <div className="melds-row">
            {melds.map((m, idx) => (
              <div
                key={idx}
                className="meld-group"
                title="点击退回手牌"
                onClick={() => {
                  setMelds((prev) => prev.filter((_, i) => i !== idx));
                  setConcealed((prev) => sortTiles([...prev, ...m.tiles.slice(0, 3)]));
                }}
              >
                {m.tiles.map((t, ti) => (
                  <TileCard key={ti} tile={t} size="sm" />
                ))}
                <span className="meld-tag">{MELD_LABELS[m.type]}</span>
              </div>
            ))}
          </div>
        ) : null}

        <div className="hand-row">
          {concealed.length === 0 ? (
            <span className="empty-hint">点击下方牌盘录入，或点右上角「📷 拍照识牌」</span>
          ) : (
            concealed.map((tile, idx) => (
              <TileCard
                key={`${tile}-${idx}`}
                tile={tile}
                size="md"
                isWinTile={
                  context.winTile === tile && idx === concealed.lastIndexOf(tile)
                }
                selected={selectedIndex === idx}
                onClick={() =>
                  setSelectedIndex((prev) => (prev === idx ? null : idx))
                }
              />
            ))
          )}
        </div>

        {selectedTile ? (
          <div className="tile-actions-bar">
            <span className="hint-text">已选：{getTileLabel(selectedTile)}</span>
            <button
              type="button"
              className="mini-btn accent"
              onClick={setSelectedAsWinTile}
            >
              设为和牌张
            </button>
            <button type="button" className="mini-btn danger" onClick={removeSelectedTile}>
              删除
            </button>
            {melds.length < 4 && selectedTileCountInHand >= 3 ? (
              <button
                type="button"
                className="mini-btn"
                onClick={() => moveSelectedToMeld('pon')}
              >
                设为碰
              </button>
            ) : null}
            {melds.length < 4 && canChiSelected ? (
              <button
                type="button"
                className="mini-btn"
                onClick={() => moveSelectedToMeld('chi')}
              >
                设为顺子
              </button>
            ) : null}
            {melds.length < 4 && selectedTileCountInHand >= 4 ? (
              <>
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => moveSelectedToMeld('ming_gang')}
                >
                  明杠
                </button>
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => moveSelectedToMeld('an_gang')}
                >
                  暗杠
                </button>
              </>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="panel">
        <div className="seg-row">
          {(
            [
              ['zimo', '自摸'],
              ['dianpao', '点炮'],
              ['qiang_gang', '抢杠胡 (包三家)'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              className={`seg-btn ${context.winType === val ? 'active' : ''}`}
              onClick={() => setContext((prev) => ({ ...prev, winType: val }))}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flag-chips">
          <button
            type="button"
            className={`chip-btn ${context.isGangKai ? 'active' : ''}`}
            onClick={() =>
              setContext((prev) => ({
                ...prev,
                isGangKai: !prev.isGangKai,
                winType: !prev.isGangKai ? 'zimo' : prev.winType,
              }))
            }
          >
            杠开
          </button>
          <button
            type="button"
            className={`chip-btn ${context.isDianGangKai ? 'active' : ''}`}
            onClick={() =>
              setContext((prev) => ({
                ...prev,
                isDianGangKai: !prev.isDianGangKai,
                isGangKai: !prev.isDianGangKai ? true : prev.isGangKai,
                winType: !prev.isDianGangKai ? 'zimo' : prev.winType,
              }))
            }
          >
            点杠杠开(包三家)
          </button>
          <button
            type="button"
            className={`chip-btn ${context.isHaiLao ? 'active' : ''}`}
            onClick={() =>
              setContext((prev) => ({ ...prev, isHaiLao: !prev.isHaiLao }))
            }
          >
            海捞
          </button>
          <button
            type="button"
            className={`chip-btn ${context.isTwelveMeldBaoTriggered ? 'active' : ''}`}
            onClick={() =>
              setContext((prev) => ({
                ...prev,
                isTwelveMeldBaoTriggered: !prev.isTwelveMeldBaoTriggered,
              }))
            }
          >
            十二张落地包三家
          </button>
          <button
            type="button"
            className={`chip-btn ${context.isTianHu ? 'active' : ''}`}
            onClick={() =>
              setContext((prev) => ({
                ...prev,
                isTianHu: !prev.isTianHu,
                isDiHu: false,
                winType: !prev.isTianHu ? 'zimo' : prev.winType,
              }))
            }
          >
            天胡(100)
          </button>
          <button
            type="button"
            className={`chip-btn ${context.isDiHu ? 'active' : ''}`}
            onClick={() =>
              setContext((prev) => ({
                ...prev,
                isDiHu: !prev.isDiHu,
                isTianHu: false,
              }))
            }
          >
            地胡(50)
          </button>
          <button
            type="button"
            className={`chip-btn ${showMaGuide ? 'active' : ''}`}
            onClick={() => setShowMaGuide((v) => !v)}
          >
            马牌口诀
          </button>
        </div>

        {showMaGuide ? (
          <div className="ma-guide">
            庄家：一五九中东 ｜ 下家：二六南发 ｜ 对家：三七西白 ｜ 上家：四八北（闲家4马，庄家4马起连庄每次+2）
          </div>
        ) : null}

        <div className="ma-seat-box">
          <div className="ma-seat-head">
            <span>庄家位置（相对胡家）</span>
            <span className="ma-rule-badge">
              {winnerSeat === 'dealer'
                ? `应翻 ${maEval.drawCount} 马`
                : '闲家固定翻 4 马'}
            </span>
          </div>
          <div className="seg-row">
            {SEAT_ORDER.map((seat) => (
              <button
                key={seat}
                type="button"
                className={`seg-btn ${winnerSeat === seat ? 'active' : ''}`}
                onClick={() => setWinnerSeat(seat)}
              >
                {SEAT_META[seat].fromWinnerLabel}
              </button>
            ))}
          </div>
          <div className="ma-seat-meta">
            <span>
              {SEAT_META[winnerSeat].winnerRoleDesc} · 中马：
              <strong>{SEAT_META[winnerSeat].horseRuleText}</strong>
            </span>
            {winnerSeat === 'dealer' ? (
              <div className="streak-ctrl">
                <span>连庄</span>
                <button
                  type="button"
                  onClick={() => setDealerStreak((s) => Math.max(0, s - 1))}
                >
                  -
                </button>
                <strong>{dealerStreak}</strong>
                <button type="button" onClick={() => setDealerStreak((s) => s + 1)}>
                  +
                </button>
              </div>
            ) : null}
          </div>
          {maTiles.length > 0 || keyboardTarget === 'ma' ? (
            <div className="ma-tiles-area">
              <div className="ma-tiles-head">
                <span>
                  已翻 {maTiles.length}/{maEval.drawCount} 马 · 中{' '}
                  <strong>{maEval.hitCount}</strong> 码
                </span>
                {maTiles.length > 0 ? (
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => setMaTiles([])}
                  >
                    清空马牌
                  </button>
                ) : null}
              </div>
              <div className="tile-strip">
                {maTiles.length === 0 ? (
                  <span className="hint-text">在下方牌盘点选翻出的马牌</span>
                ) : (
                  maEval.items.map((item, idx) => (
                    <TileCard
                      key={`${item.tile}-${idx}`}
                      tile={item.tile}
                      size="sm"
                      isWinTile={item.isHit}
                      winTagText="中"
                      badge={
                        item.isHit ? undefined : SEAT_META[item.ownerSeat].shortLabel
                      }
                      onClick={() =>
                        setMaTiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                    />
                  ))
                )}
              </div>
            </div>
          ) : null}
        </div>

        <div className="steppers-grid">
          <div className="stepper-box">
            <label>底数 (点)</label>
            <div className="stepper-ctrl">
              <button
                type="button"
                onClick={() =>
                  setContext((p) => ({ ...p, basePoints: Math.max(1, p.basePoints - 1) }))
                }
              >
                -
              </button>
              <span>{context.basePoints}</span>
              <button
                type="button"
                onClick={() =>
                  setContext((p) => ({ ...p, basePoints: p.basePoints + 1 }))
                }
              >
                +
              </button>
            </div>
          </div>

          <div className="stepper-box">
            <label>每点 (元)</label>
            <div className="stepper-ctrl">
              <button
                type="button"
                onClick={() =>
                  setContext((p) => ({ ...p, pointValue: Math.max(1, p.pointValue - 1) }))
                }
              >
                -
              </button>
              <span>{context.pointValue}</span>
              <button
                type="button"
                onClick={() =>
                  setContext((p) => ({ ...p, pointValue: p.pointValue + 1 }))
                }
              >
                +
              </button>
            </div>
          </div>

          <div className="stepper-box">
            <label>
              中码数 N{maTiles.length > 0 ? ' (按马牌)' : ''}
            </label>
            <div className="stepper-ctrl">
              <button
                type="button"
                onClick={() => {
                  const base = maTiles.length > 0 ? maEval.hitCount : context.maCount;
                  setMaTiles([]);
                  setContext((p) => ({ ...p, maCount: Math.max(0, base - 1) }));
                }}
              >
                -
              </button>
              <span>{effectiveMaCount}</span>
              <button
                type="button"
                onClick={() => {
                  const base = maTiles.length > 0 ? maEval.hitCount : context.maCount;
                  setMaTiles([]);
                  setContext((p) => ({ ...p, maCount: base + 1 }));
                }}
              >
                +
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="keyboard-target-tabs">
          <button
            type="button"
            className={`seg-btn ${keyboardTarget === 'hand' ? 'active' : ''}`}
            onClick={() => setKeyboardTarget('hand')}
          >
            🖐 录入到手牌 ({concealed.length}/{maxConcealed})
          </button>
          <button
            type="button"
            className={`seg-btn ${keyboardTarget === 'ma' ? 'active' : ''}`}
            onClick={() => setKeyboardTarget('ma')}
          >
            🐎 录入翻马牌 ({maTiles.length}/{maEval.drawCount})
          </button>
        </div>
        <div className="keyboard-rows">
          {[wanTiles, pinTiles, tiaoTiles].map((row, rowIdx) => (
            <div key={rowIdx} className="keyboard-row">
              {row.map((tile) => {
                const left = 4 - (usedCounts.get(tile) ?? 0);
                const full =
                  keyboardTarget === 'ma'
                    ? maTiles.length >= maEval.drawCount
                    : concealed.length >= maxConcealed;
                return (
                  <TileCard
                    key={tile}
                    tile={tile}
                    size="xs"
                    badge={left < 4 ? left : undefined}
                    disabled={left <= 0 || full}
                    onClick={() => handleTileKeyboardClick(tile)}
                  />
                );
              })}
            </div>
          ))}
          <div className="keyboard-row honors">
            {honorTiles.map((tile) => {
              const left = 4 - (usedCounts.get(tile) ?? 0);
              const full =
                keyboardTarget === 'ma'
                  ? maTiles.length >= maEval.drawCount
                  : concealed.length >= maxConcealed;
              return (
                <TileCard
                  key={tile}
                  tile={tile}
                  size="xs"
                  badge={left < 4 ? left : undefined}
                  disabled={left <= 0 || full}
                  onClick={() => handleTileKeyboardClick(tile)}
                />
              );
            })}
          </div>
        </div>
      </section>

      {scanFile ? (
        <PhotoScanModal
          imageFile={scanFile}
          schema={settings.schema}
          confThreshold={settings.confThreshold}
          apiConfig={settings.apiConfig}
          onApply={(tiles, scannedWinTile) => {
            setMelds([]);
            setConcealed(sortTiles(tiles));
            setSelectedIndex(null);
            setContext((prev) => ({
              ...prev,
              winTile: scannedWinTile ?? tiles[tiles.length - 1],
            }));
          }}
          onClose={() => setScanFile(null)}
        />
      ) : null}

      {showSettings ? (
        <SettingsModal
          options={settings.options}
          onChangeOptions={(options) => setSettings((s) => ({ ...s, options }))}
          schema={settings.schema}
          onChangeSchema={(schema) => setSettings((s) => ({ ...s, schema }))}
          confThreshold={settings.confThreshold}
          onChangeConf={(confThreshold) =>
            setSettings((s) => ({ ...s, confThreshold }))
          }
          apiConfig={settings.apiConfig}
          onChangeApiConfig={(apiConfig) => setSettings((s) => ({ ...s, apiConfig }))}
          onClose={() => setShowSettings(false)}
        />
      ) : null}
    </div>
  );
}
