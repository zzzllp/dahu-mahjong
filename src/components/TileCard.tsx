import type { Tile } from '../engine/types';

interface TileCardProps {
  tile: Tile;
  isWinTile?: boolean;
  winTagText?: string;
  selected?: boolean;
  size?: 'xs' | 'sm' | 'md';
  badge?: string | number;
  disabled?: boolean;
  onClick?: () => void;
}

const RANK_CN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const HONOR_DISPLAY: Record<string, { char: string; cls: string }> = {
  E: { char: '東', cls: 'tile-wind' },
  S: { char: '南', cls: 'tile-wind' },
  W: { char: '西', cls: 'tile-wind' },
  N: { char: '北', cls: 'tile-wind' },
  C: { char: '中', cls: 'tile-red' },
  F: { char: '發', cls: 'tile-green' },
  B: { char: '白', cls: 'tile-white' },
};

export function TileCard({
  tile,
  isWinTile = false,
  winTagText = '和',
  selected = false,
  size = 'md',
  badge,
  disabled = false,
  onClick,
}: TileCardProps) {
  let topText = '';
  let bottomText = '';
  let colorClass = 'tile-wind';

  if (tile.length === 2) {
    const rank = Number(tile[0]);
    const suit = tile[1];
    if (suit === 'm') {
      topText = RANK_CN[rank];
      bottomText = '萬';
      colorClass = 'tile-wan';
    } else if (suit === 'p') {
      topText = String(rank);
      bottomText = '筒';
      colorClass = rank === 1 || rank === 5 || rank === 7 ? 'tile-red' : 'tile-pin';
    } else {
      topText = String(rank);
      bottomText = '条';
      colorClass = rank === 1 || rank === 5 || rank === 7 || rank === 9 ? 'tile-tiao-accent' : 'tile-green';
    }
  } else {
    const info = HONOR_DISPLAY[tile];
    topText = info?.char ?? tile;
    colorClass = info?.cls ?? 'tile-wind';
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={[
        'mahjong-tile',
        `tile-${size}`,
        colorClass,
        isWinTile ? 'is-win-tile' : '',
        selected ? 'is-selected' : '',
        disabled ? 'is-disabled' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      aria-label={tile}
    >
      {tile === 'B' ? (
        <span className="white-dragon-box" aria-hidden="true">
          白
        </span>
      ) : (
        <>
          <span className="tile-top">{topText}</span>
          {bottomText ? <span className="tile-sub">{bottomText}</span> : null}
        </>
      )}
      {isWinTile ? <span className="win-tag">{winTagText}</span> : null}
      {badge !== undefined ? <span className="tile-badge">{badge}</span> : null}
    </button>
  );
}
