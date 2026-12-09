import type { Meld, Tile, Suit } from './types';

export const ALL_TILES: readonly Tile[] = [
  '1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m',
  '1p', '2p', '3p', '4p', '5p', '6p', '7p', '8p', '9p',
  '1s', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s',
  'E', 'S', 'W', 'N', 'C', 'F', 'B',
];

export const TERMINAL_AND_HONOR_TILES: readonly Tile[] = [
  '1m', '9m', '1p', '9p', '1s', '9s', 'E', 'S', 'W', 'N', 'C', 'F', 'B',
];

export const WIND_TILES: readonly Tile[] = ['E', 'S', 'W', 'N'];
export const DRAGON_TILES: readonly Tile[] = ['C', 'F', 'B'];
export const HONOR_TILES: readonly Tile[] = ['E', 'S', 'W', 'N', 'C', 'F', 'B'];

const GREEN_SET = new Set<Tile>(['2s', '3s', '4s', '6s', '8s', 'F']);
const BLUE_SET = new Set<Tile>(['E', 'S', 'W', 'N', 'B', '8p']);
const RED_PEACOCK_SET = new Set<Tile>(['1s', '5s', '7s', '9s', 'C']);

const TILE_ORDER = new Map<Tile, number>(ALL_TILES.map((t, i) => [t, i]));

const CN_NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

const HONOR_LABELS: Record<string, string> = {
  E: '东',
  S: '南',
  W: '西',
  N: '北',
  C: '中',
  F: '发',
  B: '白',
};

export function getTileSuit(tile: Tile): Suit {
  if (tile.length === 2) {
    return tile[1] as 'm' | 'p' | 's';
  }
  return 'z';
}

export function getTileRank(tile: Tile): number {
  if (tile.length === 2) {
    return Number(tile[0]);
  }
  return 0;
}

export function isHonor(tile: Tile): boolean {
  return tile.length === 1;
}

export function isTerminal(tile: Tile): boolean {
  if (tile.length !== 2) return false;
  const rank = Number(tile[0]);
  return rank === 1 || rank === 9;
}

export function isTerminalOrHonor(tile: Tile): boolean {
  return isHonor(tile) || isTerminal(tile);
}

export function isGreenTile(tile: Tile): boolean {
  return GREEN_SET.has(tile);
}

export function isBlueTile(tile: Tile): boolean {
  return BLUE_SET.has(tile);
}

export function isRedPeacockTile(tile: Tile): boolean {
  return RED_PEACOCK_SET.has(tile);
}

export function makeSuitTile(suit: 'm' | 'p' | 's', rank: number): Tile {
  return `${rank}${suit}` as Tile;
}

export function getTileLabel(tile: Tile): string {
  if (tile.length === 1) return HONOR_LABELS[tile] ?? tile;
  const rank = Number(tile[0]);
  const suitChar = tile[1] === 'm' ? '万' : tile[1] === 'p' ? '筒' : '条';
  return `${CN_NUM[rank]}${suitChar}`;
}

export function compareTiles(a: Tile, b: Tile): number {
  return (TILE_ORDER.get(a) ?? 99) - (TILE_ORDER.get(b) ?? 99);
}

export function sortTiles(tiles: Tile[]): Tile[] {
  return [...tiles].sort(compareTiles);
}

export function countTiles(tiles: Tile[]): Map<Tile, number> {
  const counts = new Map<Tile, number>();
  for (const t of tiles) {
    counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return counts;
}

export function validateHandTiles(concealed: Tile[], melds: Meld[]): string | null {
  if (melds.length > 4) {
    return '副露最多只能有 4 组';
  }
  const expectedConcealed = (4 - melds.length) * 3 + 2;
  if (concealed.length !== expectedConcealed) {
    return `当前有 ${melds.length} 组副露，手牌应为 ${expectedConcealed} 张（现有 ${concealed.length} 张）`;
  }

  for (const meld of melds) {
    if (meld.type === 'chi') {
      if (meld.tiles.length !== 3) return '顺子副露必须为 3 张';
      const sorted = sortTiles(meld.tiles);
      const s0 = getTileSuit(sorted[0]);
      if (
        s0 === 'z' ||
        getTileSuit(sorted[1]) !== s0 ||
        getTileSuit(sorted[2]) !== s0 ||
        getTileRank(sorted[1]) !== getTileRank(sorted[0]) + 1 ||
        getTileRank(sorted[2]) !== getTileRank(sorted[0]) + 2
      ) {
        return `无效顺子副露：${meld.tiles.map(getTileLabel).join('')}`;
      }
    } else if (meld.type === 'pon') {
      if (meld.tiles.length !== 3 || new Set(meld.tiles).size !== 1) {
        return '碰牌副露必须为 3 张相同的牌';
      }
    } else {
      if (meld.tiles.length !== 4 || new Set(meld.tiles).size !== 1) {
        return '杠牌副露必须为 4 张相同的牌';
      }
    }
  }

  const all = [...concealed, ...melds.flatMap((m) => m.tiles)];
  const counts = countTiles(all);
  for (const [tile, count] of counts) {
    if (count > 4) {
      return `${getTileLabel(tile)} 超过 4 张（当前 ${count} 张）`;
    }
  }
  return null;
}
