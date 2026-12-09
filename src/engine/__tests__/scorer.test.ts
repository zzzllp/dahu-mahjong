import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RULE_OPTIONS,
  DEFAULT_WIN_CONTEXT,
  scoreHand,
} from '../scorer';
import type { Meld, RuleOptions, Tile, WinContext } from '../types';

function evalHand(
  concealed: Tile[],
  options: Partial<RuleOptions> = {},
  context: Partial<WinContext> = {},
  melds: Meld[] = []
) {
  return scoreHand({
    concealed,
    melds,
    options: { ...DEFAULT_RULE_OPTIONS, ...options },
    context: { ...DEFAULT_WIN_CONTEXT, ...context },
  });
}

describe('大胡研习标准规则 29 种番型与算钱引擎', () => {
  it('规则原版算钱案例：混一色3番 + 中3码 = 24点 (48元)', () => {
    const res = evalHand(
      ['1m', '2m', '3m', '4m', '5m', '6m', '7m', '7m', '7m', 'E', 'E', 'E', 'S', 'S'],
      {},
      { winType: 'dianpao', maCount: 3, basePoints: 2, pointValue: 2 }
    );
    expect(res.canHu).toBe(true);
    expect(res.totalFan).toBe(3);
    expect(res.fans.map((f) => f.name)).toEqual(['混一色']);
    expect(res.basePointsTotal).toBe(6);
    expect(res.finalPoints).toBe(24);
    expect(res.finalMoney).toBe(48);
  });

  it('起胡与鸡胡规则：不足3番不可胡；开启鸡胡后仅自摸1番且不叠其他倍数', () => {
    const pingHu: Tile[] = [
      '1m', '2m', '3m', '4p', '5p', '6p', '7s', '8s', '9s', '2m', '3m', '4m', '5p', '5p',
    ];
    const blocked = evalHand(pingHu, { allowJiHu: false }, { winType: 'zimo' });
    expect(blocked.canHu).toBe(false);
    expect(blocked.meetsMinFan).toBe(false);

    const jihuZimo = evalHand(
      pingHu,
      { allowJiHu: true, menQingBonus: true, gangKaiBonus: true },
      { winType: 'zimo', isGangKai: true, maCount: 2, basePoints: 2, pointValue: 2 }
    );
    expect(jihuZimo.canHu).toBe(true);
    expect(jihuZimo.isJiHu).toBe(true);
    expect(jihuZimo.totalFan).toBe(1);
    expect(jihuZimo.finalPoints).toBe(6);

    const jihuDianpao = evalHand(pingHu, { allowJiHu: true }, { winType: 'dianpao' });
    expect(jihuDianpao.canHu).toBe(false);
  });

  it('3番/4番/6番/8番基础番型：碰碰胡、七小对、清一色、混龙6/清龙9、豪七对', () => {
    const pph = evalHand(
      ['1m', '1m', '1m', '2p', '2p', '2p', '3s', '3s', '3s', '4m', '4m', '4m', '5p', '5p'],
      {},
      { winType: 'dianpao' }
    );
    expect(pph.totalFan).toBe(3);
    expect(pph.fans.map((f) => f.name)).toContain('碰碰胡');

    const qxd = evalHand(
      ['1m', '1m', '5m', '5m', '2p', '2p', '4p', '4p', '6s', '6s', '8s', '8s', 'E', 'E']
    );
    expect(qxd.totalFan).toBe(4);
    expect(qxd.fans.map((f) => f.name)).toEqual(['七小对']);

    const qys = evalHand(
      ['1p', '2p', '3p', '2p', '3p', '4p', '5p', '6p', '7p', '9p', '9p', '9p', '8p', '8p'],
      {},
      { winType: 'dianpao' }
    );
    expect(qys.totalFan).toBe(6);
    expect(qys.fans.map((f) => f.name)).toEqual(['清一色']);

    const hunLong = evalHand(
      ['1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m', 'E', 'E', 'E', 'S', 'S']
    );
    expect(hunLong.totalFan).toBe(6);

    const qingLong = evalHand(
      ['1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m', '2m', '3m', '4m', '5m', '5m']
    );
    expect(qingLong.totalFan).toBe(9);

    const hqd = evalHand(
      ['1m', '1m', '1m', '1m', '5m', '5m', '2p', '2p', '4p', '4p', '6s', '6s', 'E', 'E']
    );
    expect(hqd.totalFan).toBe(8);
    expect(hqd.fans.map((f) => f.name)).toEqual(['豪七对']);
  });

  it('9番~16番番型：幺九、小三元、四暗刻/单骑、混幺九、十三幺/十三飞、双豪七、大三元、小四喜', () => {
    const yaoJiu = evalHand(
      ['1m', '1m', '1m', '9m', '9m', '9m', '1p', '1p', '1p', '9s', '9s', '9s', 'C', 'C'],
      {},
      { winType: 'dianpao' }
    );
    expect(yaoJiu.totalFan).toBe(9);
    expect(yaoJiu.excludedFans.map((e) => e.name)).toContain('碰碰胡');

    const xsy = evalHand(
      ['1m', '2m', '3m', 'C', 'C', 'C', 'F', 'F', 'F', 'B', 'B', '5s', '5s', '5s'],
      {},
      { winType: 'dianpao' }
    );
    expect(xsy.totalFan).toBe(9);

    const siAnKeHand: Tile[] = [
      '1m', '1m', '1m', '2p', '2p', '2p', '3s', '3s', '3s', 'E', 'E', 'E', 'N', 'N',
    ];
    const sak = evalHand(siAnKeHand, {}, { winType: 'zimo', winTile: '1m' });
    expect(sak.totalFan).toBe(10);
    expect(sak.fans.map((f) => f.name)).toEqual(['四暗刻']);

    const sakDq = evalHand(siAnKeHand, {}, { winType: 'dianpao', winTile: 'N' });
    expect(sakDq.totalFan).toBe(13);
    expect(sakDq.fans.map((f) => f.name)).toEqual(['四暗刻单骑']);

    const hunYaoJiu = evalHand(
      ['1m', '1m', '1m', '9m', '9m', '9m', 'E', 'E', 'E', 'S', 'S', 'S', 'C', 'C'],
      {},
      { winType: 'dianpao' }
    );
    expect(hunYaoJiu.totalFan).toBe(12);

    const thirteenBase: Tile[] = [
      '1m', '9m', '1p', '9p', '1s', '9s', 'E', 'S', 'W', 'N', 'C', 'F', 'B', 'E',
    ];
    expect(evalHand(thirteenBase, {}, { winTile: '1m' }).totalFan).toBe(13);
    expect(evalHand(thirteenBase, {}, { winTile: 'E' }).totalFan).toBe(16);

    const shuangHaoQi = evalHand(
      ['1m', '1m', '1m', '1m', '5m', '5m', '5m', '5m', '2s', '2s', '5s', '5s', '7s', '7s']
    );
    expect(shuangHaoQi.totalFan).toBe(16);

    const dsy = evalHand(
      ['1m', '2m', '3m', 'C', 'C', 'C', 'F', 'F', 'F', 'B', 'B', 'B', '5s', '5s'],
      {},
      { winType: 'dianpao' }
    );
    expect(dsy.totalFan).toBe(16);

    const xsx = evalHand(
      ['E', 'E', 'E', 'S', 'S', 'S', 'W', 'W', 'W', 'N', 'N', '2m', '3m', '4m'],
      {},
      { winType: 'dianpao' }
    );
    expect(xsx.totalFan).toBe(16);
    expect(xsx.excludedFans.map((e) => e.name)).toContain('混一色');
  });

  it('20番~32番高番与叠加规则：字一色、纯幺九、绿一色、蓝一色、红孔雀、清连七对、九莲宝灯、大四喜、三豪七、七星、十八罗汉', () => {
    const zys = evalHand(
      ['E', 'E', 'E', 'S', 'S', 'S', 'W', 'W', 'W', 'C', 'C', 'C', 'F', 'F'],
      {},
      { winType: 'dianpao' }
    );
    expect(zys.totalFan).toBe(20);

    const cyj = evalHand(
      ['1m', '1m', '1m', '9m', '9m', '9m', '1p', '1p', '1p', '9s', '9s', '9s', '1s', '1s'],
      {},
      { winType: 'dianpao' }
    );
    expect(cyj.totalFan).toBe(20);

    // 绿一色含发另叠混一色3番 = 23番
    const lvYiSe = evalHand(
      ['2s', '3s', '4s', '2s', '3s', '4s', '6s', '6s', '6s', '8s', '8s', 'F', 'F', 'F'],
      {},
      { winType: 'dianpao' }
    );
    expect(lvYiSe.totalFan).toBe(23);

    // 蓝一色可叠大四喜，不叠碰碰胡和混一色
    const lanSiXi = evalHand(
      ['E', 'E', 'E', 'S', 'S', 'S', 'W', 'W', 'W', 'N', 'N', 'N', '8p', '8p'],
      {},
      { winType: 'dianpao' }
    );
    expect(lanSiXi.totalFan).toBe(44);

    // 红孔雀：一五七九条与红中不叠碰碰胡和混一色；七对形缺红中叠清一色
    const hkq = evalHand(
      ['1s', '1s', '1s', '5s', '5s', '5s', '7s', '7s', '7s', '9s', '9s', 'C', 'C', 'C'],
      {},
      { winType: 'dianpao' }
    );
    expect(hkq.totalFan).toBe(24);

    const hkqQiDuiNoRed = evalHand(
      ['1s', '1s', '1s', '1s', '5s', '5s', '5s', '5s', '7s', '7s', '7s', '7s', '9s', '9s']
    );
    // 红孔雀 24 + 清一色 6 + 三豪七 32 = 62
    expect(hkqQiDuiNoRed.totalFan).toBe(62);

    const qlqd = evalHand(
      ['1m', '1m', '2m', '2m', '3m', '3m', '4m', '4m', '5m', '5m', '6m', '6m', '7m', '7m']
    );
    expect(qlqd.totalFan).toBe(24);

    const jkbd = evalHand(
      ['1m', '1m', '1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m', '9m', '9m', '5m'],
      { menQingBonus: true },
      { winType: 'zimo' }
    );
    expect(jkbd.totalFan).toBe(24);

    const qiXing = evalHand(['E', 'E', 'S', 'S', 'W', 'W', 'N', 'N', 'C', 'C', 'F', 'F', 'B', 'B']);
    expect(qiXing.totalFan).toBe(32);

    // 双豪七可带三元；豪七不带三元
    const shqDragon = evalHand(
      ['C', 'C', 'C', 'C', 'F', 'F', 'F', 'F', 'B', 'B', '2m', '2m', '3m', '3m']
    );
    expect(shqDragon.fans.map((f) => f.name)).toContain('小三元');

    const shaoSan = evalHand(
      ['C', 'C', 'C', 'C', 'F', 'F', 'F', 'F', 'B', 'B', 'B', 'B', '2m', '2m']
    );
    expect(shaoSan.totalFan).toBe(32 + 16 + 3);

    const sblh = evalHand(
      ['N', 'N'],
      {},
      { winType: 'zimo' },
      [
        { type: 'an_gang', tiles: ['1m', '1m', '1m', '1m'] },
        { type: 'an_gang', tiles: ['9p', '9p', '9p', '9p'] },
        { type: 'ming_gang', tiles: ['5s', '5s', '5s', '5s'] },
        { type: 'bu_gang', tiles: ['E', 'E', 'E', 'E'] },
      ]
    );
    expect(sblh.totalFan).toBe(36);
  });

  it('天地胡、可选规则与包三家机制', () => {
    const baseHand: Tile[] = [
      '1m', '2m', '3m', '4m', '5m', '6m', '7m', '7m', 'E', 'E', 'E', 'S', 'S', '7m',
    ];
    const tianHu = evalHand(baseHand, {}, { isTianHu: true, winType: 'zimo' });
    expect(tianHu.totalFan).toBe(103);

    const diHu = evalHand(baseHand, {}, { isDiHu: true, winType: 'dianpao' });
    expect(diHu.totalFan).toBe(53);

    const baoTwelve = evalHand(
      ['1m', '2m', '3m', '1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m', '5m', '5m'],
      { twelveMeldBao: true },
      { winType: 'zimo', isTwelveMeldBaoTriggered: true, maCount: 0, basePoints: 2, pointValue: 2 }
    );
    expect(baoTwelve.totalFan).toBe(9);
    expect(baoTwelve.settlement.responsibility).toBe('bao_san_jia');
    expect(baoTwelve.settlement.totalPoints).toBe(54);
  });

  it('多重拆解选最高番：111222333m + 444m + 55m 应识别碰碰胡+清一色', () => {
    const res = evalHand(
      ['1m', '1m', '1m', '2m', '2m', '2m', '3m', '3m', '3m', '4m', '4m', '4m', '5m', '5m'],
      {},
      { winType: 'dianpao' }
    );
    expect(res.totalFan).toBe(9);
    expect(res.fans.map((f) => f.name)).toContain('碰碰胡');
    expect(res.fans.map((f) => f.name)).toContain('清一色');
  });
});
