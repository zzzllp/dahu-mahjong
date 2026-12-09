import { getTileRank, isHonor } from './tiles';
import type { SeatRelation, Tile } from './types';

export interface SeatMeta {
  seat: SeatRelation;
  /** Dealer-relative label from Rule 11 */
  dealerRelativeLabel: string;
  /** Winner-relative label ("where is the dealer relative to me?") */
  fromWinnerLabel: string;
  winnerRoleDesc: string;
  shortLabel: string;
  horseRuleText: string;
}

export const SEAT_ORDER: readonly SeatRelation[] = [
  'dealer',
  'next',
  'opposite',
  'prev',
];

export const SEAT_META: Record<SeatRelation, SeatMeta> = {
  dealer: {
    seat: 'dealer',
    dealerRelativeLabel: '庄家',
    fromWinnerLabel: '我是庄家',
    winnerRoleDesc: '胡家即庄家',
    shortLabel: '庄',
    horseRuleText: '一、五、九、中、东',
  },
  next: {
    seat: 'next',
    dealerRelativeLabel: '庄的下家',
    fromWinnerLabel: '庄在上家',
    winnerRoleDesc: '胡家为庄的下家',
    shortLabel: '下',
    horseRuleText: '二、六、南、发',
  },
  opposite: {
    seat: 'opposite',
    dealerRelativeLabel: '庄的对家',
    fromWinnerLabel: '庄在对家',
    winnerRoleDesc: '胡家为庄的对家',
    shortLabel: '对',
    horseRuleText: '三、七、西、白',
  },
  prev: {
    seat: 'prev',
    dealerRelativeLabel: '庄的上家',
    fromWinnerLabel: '庄在下家',
    winnerRoleDesc: '胡家为庄的上家',
    shortLabel: '上',
    horseRuleText: '四、八、北',
  },
};

export function getMaDrawCount(seat: SeatRelation, dealerStreak: number): number {
  if (seat === 'dealer') {
    return 4 + Math.max(0, Math.floor(dealerStreak)) * 2;
  }
  // Non-dealers always draw 4 horses regardless of dealer streak
  return 4;
}

export function getTileMaSeat(tile: Tile): SeatRelation {
  if (isHonor(tile)) {
    if (tile === 'E' || tile === 'C') return 'dealer';
    if (tile === 'S' || tile === 'F') return 'next';
    if (tile === 'W' || tile === 'B') return 'opposite';
    return 'prev';
  }
  const rank = getTileRank(tile);
  const mod = (rank - 1) % 4;
  if (mod === 0) return 'dealer';
  if (mod === 1) return 'next';
  if (mod === 2) return 'opposite';
  return 'prev';
}

export interface EvaluatedMaTile {
  tile: Tile;
  ownerSeat: SeatRelation;
  isHit: boolean;
}

export interface MaEvaluation {
  drawCount: number;
  hitCount: number;
  items: EvaluatedMaTile[];
}

export function evaluateMaTiles(
  maTiles: Tile[],
  winnerSeat: SeatRelation,
  dealerStreak: number
): MaEvaluation {
  const drawCount = getMaDrawCount(winnerSeat, dealerStreak);
  const items = maTiles.map((tile) => {
    const ownerSeat = getTileMaSeat(tile);
    return {
      tile,
      ownerSeat,
      isHit: ownerSeat === winnerSeat,
    };
  });
  const hitCount = items.filter((item) => item.isHit).length;
  return { drawCount, hitCount, items };
}
