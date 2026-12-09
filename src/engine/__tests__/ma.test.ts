import { describe, expect, it } from 'vitest';
import { evaluateMaTiles, getMaDrawCount, getTileMaSeat, SEAT_META } from '../ma';
import { DEFAULT_RULE_OPTIONS, DEFAULT_WIN_CONTEXT, scoreHand } from '../scorer';
import { ALL_TILES } from '../tiles';
import type { Tile } from '../types';

describe('抓马与庄家方位关系', () => {
  it('胡家视角选庄家位置（庄在上家=庄的下家，庄在下家=庄的上家）映射准确', () => {
    expect(SEAT_META.dealer.fromWinnerLabel).toBe('我是庄家');
    expect(SEAT_META.dealer.horseRuleText).toBe('一、五、九、中、东');
    expect(SEAT_META.next.fromWinnerLabel).toBe('庄在上家');
    expect(SEAT_META.next.winnerRoleDesc).toBe('胡家为庄的下家');
    expect(SEAT_META.next.horseRuleText).toBe('二、六、南、发');
    expect(SEAT_META.opposite.fromWinnerLabel).toBe('庄在对家');
    expect(SEAT_META.opposite.horseRuleText).toBe('三、七、西、白');
    expect(SEAT_META.prev.fromWinnerLabel).toBe('庄在下家');
    expect(SEAT_META.prev.winnerRoleDesc).toBe('胡家为庄的上家');
    expect(SEAT_META.prev.horseRuleText).toBe('四、八、北');
  });

  it('庄家4马且连庄每次+2，闲家固定4马', () => {
    expect(getMaDrawCount('dealer', 0)).toBe(4);
    expect(getMaDrawCount('dealer', 1)).toBe(6);
    expect(getMaDrawCount('dealer', 2)).toBe(8);
    expect(getMaDrawCount('next', 3)).toBe(4);
    expect(getMaDrawCount('opposite', 2)).toBe(4);
    expect(getMaDrawCount('prev', 5)).toBe(4);
  });

  it('全部34种牌的抓马方位归属严格符合规则 11', () => {
    const expected: Record<string, Tile[]> = {
      dealer: ['1m', '5m', '9m', '1p', '5p', '9p', '1s', '5s', '9s', 'C', 'E'],
      next: ['2m', '6m', '2p', '6p', '2s', '6s', 'S', 'F'],
      opposite: ['3m', '7m', '3p', '7p', '3s', '7s', 'W', 'B'],
      prev: ['4m', '8m', '4p', '8p', '4s', '8s', 'N'],
    };

    const seen = new Set<Tile>();
    for (const [seat, tiles] of Object.entries(expected)) {
      for (const tile of tiles) {
        expect(getTileMaSeat(tile)).toBe(seat);
        seen.add(tile);
      }
    }
    expect(seen.size).toBe(ALL_TILES.length);
  });

  it('对家翻出 [3m, 7s, B, E] 应中3马并联动混一色算得 24点 / 48元', () => {
    const maEval = evaluateMaTiles(['3m', '7s', 'B', 'E'], 'opposite', 2);
    expect(maEval.drawCount).toBe(4);
    expect(maEval.hitCount).toBe(3);
    expect(maEval.items.map((x) => x.isHit)).toEqual([true, true, true, false]);
    expect(maEval.items[3].ownerSeat).toBe('dealer');

    const res = scoreHand({
      concealed: ['1m', '2m', '3m', '4m', '5m', '6m', '7m', '7m', '7m', 'E', 'E', 'E', 'S', 'S'],
      melds: [],
      options: DEFAULT_RULE_OPTIONS,
      context: {
        ...DEFAULT_WIN_CONTEXT,
        winType: 'dianpao',
        winnerSeat: 'opposite',
        dealerStreak: 2,
        maCount: maEval.hitCount,
        basePoints: 2,
        pointValue: 2,
      },
    });
    expect(res.totalFan).toBe(3);
    expect(res.finalPoints).toBe(24);
    expect(res.finalMoney).toBe(48);
  });
});
