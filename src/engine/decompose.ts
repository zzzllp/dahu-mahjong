import {
  ALL_TILES,
  TERMINAL_AND_HONOR_TILES,
  countTiles,
  getTileRank,
  getTileSuit,
  isHonor,
  makeSuitTile,
  sortTiles,
} from './tiles';
import type { Decomposition, Meld, StandardSet, Tile } from './types';

function meldToStandardSet(meld: Meld): StandardSet {
  const sorted = sortTiles(meld.tiles);
  if (meld.type === 'chi') {
    return { kind: 'chi', tiles: sorted, concealed: false, meldType: 'chi' };
  }
  if (meld.type === 'pon') {
    return { kind: 'pon', tiles: sorted, concealed: false, meldType: 'pon' };
  }
  return {
    kind: 'gang',
    tiles: sorted,
    concealed: meld.type === 'an_gang',
    meldType: meld.type,
  };
}

/**
 * Enumerate all distinct decompositions of the remaining concealed tiles into
 * pure sets (triplets or sequences) with no pair left.
 */
function findConcealedSets(
  counts: Map<Tile, number>,
  neededSets: number,
  minTileIdx: number,
  acc: StandardSet[],
  results: StandardSet[][],
  seenKeys: Set<string>
): void {
  if (acc.length === neededSets) {
    const key = acc
      .map((s) => `${s.kind}:${s.tiles.join(',')}`)
      .sort()
      .join('|');
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      results.push([...acc]);
    }
    return;
  }

  let firstIdx = -1;
  for (let i = minTileIdx; i < ALL_TILES.length; i++) {
    if ((counts.get(ALL_TILES[i]) ?? 0) > 0) {
      firstIdx = i;
      break;
    }
  }
  if (firstIdx === -1) return;

  const tile = ALL_TILES[firstIdx];
  const cnt = counts.get(tile) ?? 0;

  if (cnt >= 3) {
    counts.set(tile, cnt - 3);
    acc.push({ kind: 'pon', tiles: [tile, tile, tile], concealed: true });
    findConcealedSets(counts, neededSets, firstIdx, acc, results, seenKeys);
    acc.pop();
    counts.set(tile, cnt);
  }

  if (!isHonor(tile)) {
    const suit = getTileSuit(tile) as 'm' | 'p' | 's';
    const rank = getTileRank(tile);
    if (rank <= 7) {
      const t2 = makeSuitTile(suit, rank + 1);
      const t3 = makeSuitTile(suit, rank + 2);
      const c2 = counts.get(t2) ?? 0;
      const c3 = counts.get(t3) ?? 0;
      if (c2 >= 1 && c3 >= 1) {
        counts.set(tile, cnt - 1);
        counts.set(t2, c2 - 1);
        counts.set(t3, c3 - 1);
        acc.push({ kind: 'chi', tiles: [tile, t2, t3], concealed: true });
        findConcealedSets(counts, neededSets, firstIdx, acc, results, seenKeys);
        acc.pop();
        counts.set(tile, cnt);
        counts.set(t2, c2);
        counts.set(t3, c3);
      }
    }
  }
}

function trySevenPairs(concealed: Tile[], melds: Meld[]): Decomposition | null {
  if (melds.length > 0 || concealed.length !== 14) return null;
  const counts = countTiles(concealed);
  const pairs: Array<{ tile: Tile; count: 2 | 4 }> = [];

  for (const tile of ALL_TILES) {
    const c = counts.get(tile) ?? 0;
    if (c === 0) continue;
    if (c !== 2 && c !== 4) return null;
    pairs.push({ tile, count: c });
  }

  return {
    kind: 'seven_pairs',
    sets: [],
    pairs,
  };
}

function tryThirteenOrphans(
  concealed: Tile[],
  melds: Meld[],
  winTile?: Tile
): Decomposition | null {
  if (melds.length > 0 || concealed.length !== 14) return null;
  const counts = countTiles(concealed);
  let pairTile: Tile | undefined;

  for (const tile of TERMINAL_AND_HONOR_TILES) {
    const c = counts.get(tile) ?? 0;
    if (c === 0) return null;
    if (c === 2) {
      if (pairTile) return null;
      pairTile = tile;
    } else if (c !== 1) {
      return null;
    }
  }
  if (!pairTile) return null;

  // Ensure no non-terminal/honor tiles exist
  let sum = 0;
  for (const tile of TERMINAL_AND_HONOR_TILES) {
    sum += counts.get(tile) ?? 0;
  }
  if (sum !== 14) return null;

  const thirteenWaitAll = winTile !== undefined && winTile === pairTile;
  return {
    kind: 'thirteen_orphans',
    sets: [],
    pair: pairTile,
    thirteenWaitAll,
  };
}

export function enumerateDecompositions(
  concealed: Tile[],
  melds: Meld[],
  winTile?: Tile
): Decomposition[] {
  const results: Decomposition[] = [];

  const thirteen = tryThirteenOrphans(concealed, melds, winTile);
  if (thirteen) results.push(thirteen);

  const sevenPairs = trySevenPairs(concealed, melds);
  if (sevenPairs) results.push(sevenPairs);

  const neededSets = 4 - melds.length;
  const meldSets = melds.map(meldToStandardSet);
  const baseCounts = countTiles(concealed);

  for (const pairCandidate of ALL_TILES) {
    const c = baseCounts.get(pairCandidate) ?? 0;
    if (c < 2) continue;

    const working = new Map(baseCounts);
    working.set(pairCandidate, c - 2);
    const concealedSetsList: StandardSet[][] = [];
    findConcealedSets(working, neededSets, 0, [], concealedSetsList, new Set());

    for (const cSets of concealedSetsList) {
      results.push({
        kind: 'standard',
        sets: [...meldSets, ...cSets],
        pair: pairCandidate,
      });
    }
  }

  return results;
}
