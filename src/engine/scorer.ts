import { enumerateDecompositions } from './decompose';
import {
  DRAGON_TILES,
  WIND_TILES,
  countTiles,
  getTileRank,
  getTileSuit,
  isBlueTile,
  isGreenTile,
  isHonor,
  isRedPeacockTile,
  isTerminalOrHonor,
  validateHandTiles,
} from './tiles';
import type {
  Decomposition,
  ExcludedFanItem,
  FanItem,
  HandInput,
  Meld,
  RuleOptions,
  ScoreResult,
  SettlementInfo,
  Tile,
  WinContext,
} from './types';

export const DEFAULT_RULE_OPTIONS: RuleOptions = {
  twelveMeldBao: true,
  menQingBonus: false,
  haiLaoBonus: false,
  gangKaiBonus: true,
  allowJiHu: false,
};

export const DEFAULT_WIN_CONTEXT: WinContext = {
  winType: 'zimo',
  isGangKai: false,
  isDianGangKai: false,
  isHaiLao: false,
  isTianHu: false,
  isDiHu: false,
  isTwelveMeldBaoTriggered: false,
  basePoints: 2,
  pointValue: 2,
  maCount: 0,
};

const INTRINSIC_MEN_QING_FANS = new Set([
  'qi_xiao_dui',
  'hao_qi_dui',
  'shuang_hao_qi',
  'san_hao_qi',
  'qing_lian_qi_dui',
  'qi_xing',
  'shi_san_yao',
  'shi_san_fei',
  'si_an_ke',
  'si_an_ke_dan_qi',
  'jiu_lian_bao_deng',
]);

function isOpenMeld(meld: Meld): boolean {
  return meld.type !== 'an_gang';
}

function isPureNineGates(concealed: Tile[], melds: Meld[]): boolean {
  if (melds.length > 0 || concealed.length !== 14) return false;
  const suit = getTileSuit(concealed[0]);
  if (suit === 'z') return false;
  if (!concealed.every((t) => getTileSuit(t) === suit)) return false;

  const rankCounts = Array(10).fill(0);
  for (const t of concealed) {
    rankCounts[getTileRank(t)] += 1;
  }
  const required = [0, 3, 1, 1, 1, 1, 1, 1, 1, 3];
  for (let r = 1; r <= 9; r++) {
    if (rankCounts[r] < required[r]) return false;
  }
  return true;
}

function isQingLianQiDui(decomp: Decomposition): boolean {
  if (decomp.kind !== 'seven_pairs' || !decomp.pairs || decomp.pairs.length !== 7) {
    return false;
  }
  const tiles = decomp.pairs.map((p) => p.tile);
  const suit = getTileSuit(tiles[0]);
  if (suit === 'z') return false;
  if (!tiles.every((t) => getTileSuit(t) === suit)) return false;
  const ranks = tiles.map(getTileRank).sort((a, b) => a - b);
  for (let i = 1; i < ranks.length; i++) {
    if (ranks[i] !== ranks[i - 1] + 1) return false;
  }
  return true;
}

function evaluateDecomposition(
  decomp: Decomposition,
  allTiles: Tile[],
  concealed: Tile[],
  melds: Meld[],
  context: WinContext,
  options: RuleOptions
): {
  fans: FanItem[];
  excludedFans: ExcludedFanItem[];
  totalFan: number;
  isJiHu: boolean;
} {
  const candidates = new Map<string, FanItem>();
  const excluded: ExcludedFanItem[] = [];

  const addCandidate = (id: string, name: string, fan: number, note?: string) => {
    candidates.set(id, { id, name, fan, note });
  };

  const exclude = (id: string, reason: string) => {
    const item = candidates.get(id);
    if (item) {
      candidates.delete(id);
      excluded.push({ id: item.id, name: item.name, fan: item.fan, reason });
    }
  };

  // Opening win events
  if (context.isTianHu && context.winType === 'zimo' && melds.length === 0) {
    addCandidate('tian_hu', '天胡', 100);
  } else if (context.isDiHu && melds.length === 0) {
    addCandidate('di_hu', '地胡', 50);
  }

  // Suit / tile-set composition checks
  const numericSuits = new Set<string>();
  let hasHonor = false;
  for (const t of allTiles) {
    const s = getTileSuit(t);
    if (s === 'z') hasHonor = true;
    else numericSuits.add(s);
  }

  const allSameSuitNoHonor = numericSuits.size === 1 && !hasHonor;
  const oneSuitWithHonor = numericSuits.size === 1 && hasHonor;
  const allHonors = numericSuits.size === 0 && hasHonor;
  const allTerminalOrHonor = allTiles.every(isTerminalOrHonor);
  const allTerminalsOnly = allTiles.every((t) => !isHonor(t) && isTerminalOrHonor(t));

  if (allHonors) {
    addCandidate('zi_yi_se', '字一色', 20);
  } else if (allTerminalsOnly) {
    addCandidate('chun_yao_jiu', '纯幺九', 20);
  } else if (allTerminalOrHonor && numericSuits.size === 1 && decomp.kind !== 'thirteen_orphans') {
    addCandidate('hun_yao_jiu', '混幺九', 12);
  } else if (allTerminalOrHonor && decomp.kind !== 'thirteen_orphans') {
    addCandidate('yao_jiu', '幺九', 9);
  }

  if (allSameSuitNoHonor) {
    addCandidate('qing_yi_se', '清一色', 6);
  } else if (oneSuitWithHonor) {
    addCandidate('hun_yi_se', '混一色', 3);
  }

  if (allTiles.every(isGreenTile)) {
    addCandidate('lv_yi_se', '绿一色', 20);
  }

  if (allTiles.every(isBlueTile) && allTiles.includes('8p')) {
    addCandidate('lan_yi_se', '蓝一色', 20);
  }

  const allRedPeacock = allTiles.every(isRedPeacockTile);
  if (allRedPeacock && (allTiles.includes('C') || decomp.kind === 'seven_pairs')) {
    addCandidate('hong_kong_que', '红孔雀', 24);
  }

  // Shape-specific evaluations
  if (decomp.kind === 'thirteen_orphans') {
    if (decomp.thirteenWaitAll) {
      addCandidate('shi_san_fei', '十三飞', 16);
    } else {
      addCandidate('shi_san_yao', '十三幺', 13);
    }
  }

  let quadCount = 0;
  if (decomp.kind === 'seven_pairs' && decomp.pairs) {
    quadCount = decomp.pairs.filter((p) => p.count === 4).length;

    const allSevenHonors =
      decomp.pairs.length === 7 && decomp.pairs.every((p) => isHonor(p.tile));
    if (allSevenHonors) {
      addCandidate('qi_xing', '七星', 32);
    } else if (isQingLianQiDui(decomp)) {
      addCandidate('qing_lian_qi_dui', '清连七对', 24);
    } else if (quadCount === 3) {
      addCandidate('san_hao_qi', '三豪七', 32);
    } else if (quadCount === 2) {
      addCandidate('shuang_hao_qi', '双豪七', 16);
    } else if (quadCount === 1) {
      addCandidate('hao_qi_dui', '豪七对', 8);
    } else {
      addCandidate('qi_xiao_dui', '七小对', 4);
    }
  }

  if (decomp.kind === 'standard') {
    if (isPureNineGates(concealed, melds)) {
      addCandidate('jiu_lian_bao_deng', '九莲宝灯', 24);
    }

    const allSetsTripletOrGang = decomp.sets.every(
      (s) => s.kind === 'pon' || s.kind === 'gang'
    );
    if (allSetsTripletOrGang) {
      addCandidate('peng_peng_hu', '碰碰胡', 3);
    }

    // Check 1-9 straight (一条龙): requires 123, 456, 789 of the same suit AND 混一色 or 清一色
    if (allSameSuitNoHonor || oneSuitWithHonor) {
      const targetSuit = [...numericSuits][0];
      const has123 = decomp.sets.some(
        (s) => s.kind === 'chi' && s.tiles[0] === `${1}${targetSuit}`
      );
      const has456 = decomp.sets.some(
        (s) => s.kind === 'chi' && s.tiles[0] === `${4}${targetSuit}`
      );
      const has789 = decomp.sets.some(
        (s) => s.kind === 'chi' && s.tiles[0] === `${7}${targetSuit}`
      );
      if (has123 && has456 && has789) {
        addCandidate('yi_tiao_long', '一条龙', 3, allSameSuitNoHonor ? '清龙共9番' : '混龙共6番');
      }
    }

    // Eighteen Arhats (十八罗汉)
    const gangCount = melds.filter(
      (m) => m.type === 'ming_gang' || m.type === 'bu_gang' || m.type === 'an_gang'
    ).length;
    if (gangCount === 4) {
      const anGangCount = melds.filter((m) => m.type === 'an_gang').length;
      addCandidate(
        'shi_ba_luo_han',
        '十八罗汉',
        32 + anGangCount * 2,
        anGangCount > 0 ? `含${anGangCount}暗杠另+${anGangCount * 2}番` : undefined
      );
    }

    // Four Concealed Triplets (四暗刻 / 四暗刻单骑)
    const hasOpen = melds.some(isOpenMeld);
    if (!hasOpen && allSetsTripletOrGang) {
      const winTile = context.winTile;
      const isPairWait = winTile !== undefined && winTile === decomp.pair;
      if (isPairWait) {
        addCandidate('si_an_ke_dan_qi', '四暗刻单骑', 13);
      } else if (context.winType === 'zimo' || context.winType === 'qiang_gang') {
        addCandidate('si_an_ke', '四暗刻', 10);
      }
    }
  }

  // Dragons & Winds checks (三元 / 四喜)
  // Per rule 6: 七对、豪七不带三元四喜；双豪七、三豪七可带三元；三豪七可带四喜
  const counts = countTiles(allTiles);
  const canHaveDragons =
    decomp.kind === 'standard' ||
    (decomp.kind === 'seven_pairs' && quadCount >= 2);
  const canHaveWinds =
    decomp.kind === 'standard' ||
    (decomp.kind === 'seven_pairs' && quadCount >= 3);

  const countGroupStatus = (group: readonly Tile[]) => {
    let tripletOrMore = 0;
    let pairCount = 0;
    for (const t of group) {
      const c = counts.get(t) ?? 0;
      if (c >= 3) tripletOrMore += 1;
      else if (c === 2) pairCount += 1;
    }
    return { tripletOrMore, pairCount };
  };

  if (canHaveDragons) {
    const { tripletOrMore, pairCount } = countGroupStatus(DRAGON_TILES);
    if (tripletOrMore === 3) {
      addCandidate('da_san_yuan', '大三元', 16);
    } else if (tripletOrMore === 2 && pairCount === 1) {
      addCandidate('xiao_san_yuan', '小三元', 9);
    }
  }

  if (canHaveWinds) {
    const { tripletOrMore, pairCount } = countGroupStatus(WIND_TILES);
    if (tripletOrMore === 4) {
      addCandidate('da_si_xi', '大四喜', 24);
    } else if (tripletOrMore === 3 && pairCount === 1) {
      addCandidate('xiao_si_xi', '小四喜', 16);
    }
  }

  // --- Apply 8 Stacking & Exclusion Rules (docs Section 四) ---

  // Rule 5c: 九莲宝灯不叠加 (excludes all other tile-pattern fans)
  if (candidates.has('jiu_lian_bao_deng')) {
    for (const id of [...candidates.keys()]) {
      if (id !== 'jiu_lian_bao_deng' && id !== 'tian_hu' && id !== 'di_hu') {
        exclude(id, '九莲宝灯不叠加');
      }
    }
  }

  // Rule 5a: 七星不叠字一色和七对（且不叠三元四喜）
  if (candidates.has('qi_xing')) {
    exclude('zi_yi_se', '七星不叠字一色');
    exclude('qi_xiao_dui', '七星不叠七对');
    exclude('da_san_yuan', '七星不叠三元');
    exclude('xiao_san_yuan', '七星不叠三元');
    exclude('da_si_xi', '七星不叠四喜');
    exclude('xiao_si_xi', '七星不叠四喜');
  }

  // Rule 5b: 清连七对不叠清一色和七对
  if (candidates.has('qing_lian_qi_dui')) {
    exclude('qing_yi_se', '清连七对不叠清一色');
    exclude('qi_xiao_dui', '清连七对不叠七对');
  }

  // Rule 4: 蓝一色、红孔雀不叠碰碰胡和混一色
  if (candidates.has('lan_yi_se')) {
    exclude('peng_peng_hu', '蓝一色不叠碰碰胡');
    exclude('hun_yi_se', '蓝一色不叠混一色');
  }
  if (candidates.has('hong_kong_que')) {
    exclude('peng_peng_hu', '红孔雀不叠碰碰胡');
    exclude('hun_yi_se', '红孔雀不叠混一色');
  }

  // Rule 3: 小四喜、大四喜不叠混一色；十八罗汉不叠四暗刻
  if (candidates.has('da_si_xi')) {
    exclude('hun_yi_se', '大四喜不叠混一色');
    exclude('peng_peng_hu', '大四喜不叠碰碰胡');
  }
  if (candidates.has('xiao_si_xi')) {
    exclude('hun_yi_se', '小四喜不叠混一色');
  }
  if (candidates.has('shi_ba_luo_han')) {
    exclude('peng_peng_hu', '十八罗汉不叠碰碰胡');
    exclude('si_an_ke', '十八罗汉不叠四暗刻');
    exclude('si_an_ke_dan_qi', '十八罗汉不叠四暗刻单骑');
  }

  // Rule 2: 幺九、混幺九、纯幺九、字一色、大四喜、十八罗汉、四暗刻不叠碰碰胡
  if (candidates.has('si_an_ke_dan_qi')) {
    exclude('si_an_ke', '四暗刻单骑不叠四暗刻');
    exclude('peng_peng_hu', '四暗刻单骑不叠碰碰胡');
  }
  if (candidates.has('si_an_ke')) {
    exclude('peng_peng_hu', '四暗刻不叠碰碰胡');
  }
  if (candidates.has('zi_yi_se')) {
    exclude('peng_peng_hu', '字一色不叠碰碰胡');
    exclude('hun_yi_se', '字一色不叠混一色');
    exclude('yao_jiu', '字一色已包含幺九');
  }
  if (candidates.has('chun_yao_jiu')) {
    exclude('peng_peng_hu', '纯幺九不叠碰碰胡');
    exclude('yao_jiu', '纯幺九已包含幺九');
  }
  if (candidates.has('hun_yao_jiu')) {
    exclude('peng_peng_hu', '混幺九不叠碰碰胡');
    exclude('hun_yi_se', '混幺九已包含混一色');
    exclude('yao_jiu', '混幺九已包含幺九');
  }
  if (candidates.has('yao_jiu')) {
    exclude('peng_peng_hu', '幺九不叠碰碰胡');
  }

  // Optional bonuses (only when not Nine Gates, and checked against JiHu later)
  const hasIntrinsicMenQing = [...candidates.keys()].some((id) =>
    INTRINSIC_MEN_QING_FANS.has(id)
  );
  const isActuallyMenQing = !melds.some(isOpenMeld);
  if (options.menQingBonus && isActuallyMenQing && !hasIntrinsicMenQing) {
    addCandidate('opt_men_qing', '门清', 1, '可选规则');
  }
  if (
    options.gangKaiBonus &&
    context.isGangKai &&
    context.winType === 'zimo' &&
    !candidates.has('jiu_lian_bao_deng')
  ) {
    addCandidate('opt_gang_kai', '杠开', 1, '可选规则');
  }
  if (
    options.haiLaoBonus &&
    context.isHaiLao &&
    !candidates.has('jiu_lian_bao_deng')
  ) {
    addCandidate('opt_hai_lao', '海捞', 1, '可选规则');
  }

  const fans = [...candidates.values()].sort((a, b) => b.fan - a.fan);
  const rawTotalFan = fans.reduce((sum, f) => sum + f.fan, 0);

  // JiHu handling: if hand is valid winning shape with < 3 fan and allowJiHu is enabled on zimo
  if (rawTotalFan < 3 && options.allowJiHu && context.winType === 'zimo') {
    return {
      fans: [{ id: 'ji_hu', name: '鸡胡（自摸）', fan: 1, note: '不叠其他倍数' }],
      excludedFans: excluded,
      totalFan: 1,
      isJiHu: true,
    };
  }

  return {
    fans,
    excludedFans: excluded,
    totalFan: rawTotalFan,
    isJiHu: false,
  };
}

function buildSettlement(
  canHu: boolean,
  totalFan: number,
  isJiHu: boolean,
  context: WinContext,
  options: RuleOptions
): {
  basePointsTotal: number;
  finalPoints: number;
  finalMoney: number;
  settlement: SettlementInfo;
} {
  if (!canHu) {
    return {
      basePointsTotal: 0,
      finalPoints: 0,
      finalMoney: 0,
      settlement: {
        responsibility: 'none',
        perPayerPoints: 0,
        totalPoints: 0,
        totalMoney: 0,
        summary: '未满足胡牌条件',
      },
    };
  }

  const basePointsTotal = context.basePoints * totalFan;
  const finalPoints = basePointsTotal * (context.maCount + 1);
  const finalMoney = finalPoints * context.pointValue;

  if (context.winType === 'qiang_gang') {
    const totalPoints = finalPoints * 3;
    const totalMoney = finalMoney * 3;
    return {
      basePointsTotal,
      finalPoints,
      finalMoney,
      settlement: {
        responsibility: 'bao_san_jia',
        baoReason: '抢杠胡：被抢杠家包三家',
        perPayerPoints: totalPoints,
        totalPoints,
        totalMoney,
        summary: `被抢杠家包三家，共收 ${totalPoints} 点（${totalMoney} 元）`,
      },
    };
  }

  if (context.winType === 'zimo') {
    if (context.isDianGangKai && context.isGangKai) {
      const totalPoints = finalPoints * 3;
      const totalMoney = finalMoney * 3;
      return {
        basePointsTotal,
        finalPoints,
        finalMoney,
        settlement: {
          responsibility: 'bao_san_jia',
          baoReason: '点杠杠开：放杠家包三家',
          perPayerPoints: totalPoints,
          totalPoints,
          totalMoney,
          summary: `放杠家包三家，共收 ${totalPoints} 点（${totalMoney} 元）`,
        },
      };
    }

    if (
      options.twelveMeldBao &&
      context.isTwelveMeldBaoTriggered &&
      !isJiHu &&
      totalFan >= 6
    ) {
      const totalPoints = finalPoints * 3;
      const totalMoney = finalMoney * 3;
      return {
        basePointsTotal,
        finalPoints,
        finalMoney,
        settlement: {
          responsibility: 'bao_san_jia',
          baoReason: '十二张落地包三家（≥6番自摸）',
          perPayerPoints: totalPoints,
          totalPoints,
          totalMoney,
          summary: `点碰/杠者包三家，共收 ${totalPoints} 点（${totalMoney} 元）`,
        },
      };
    }

    const totalPoints = finalPoints * 3;
    const totalMoney = finalMoney * 3;
    return {
      basePointsTotal,
      finalPoints,
      finalMoney,
      settlement: {
        responsibility: 'zimo_each',
        perPayerPoints: finalPoints,
        totalPoints,
        totalMoney,
        summary: `自摸收三家：每家 ${finalPoints} 点（${finalMoney} 元），共 ${totalPoints} 点（${totalMoney} 元）`,
      },
    };
  }

  return {
    basePointsTotal,
    finalPoints,
    finalMoney,
    settlement: {
      responsibility: 'dianpao_single',
      perPayerPoints: finalPoints,
      totalPoints: finalPoints,
      totalMoney: finalMoney,
      summary: `放炮单赔：收放炮者 ${finalPoints} 点（${finalMoney} 元）`,
    },
  };
}

export function scoreHand(input: HandInput): ScoreResult {
  const { concealed, melds, context, options } = input;
  const validationError = validateHandTiles(concealed, melds);
  if (validationError) {
    return {
      isValidInput: false,
      validationError,
      canHu: false,
      meetsMinFan: false,
      isJiHu: false,
      totalFan: 0,
      minFanRequired: 3,
      fans: [],
      excludedFans: [],
      basePointsTotal: 0,
      finalPoints: 0,
      finalMoney: 0,
      settlement: {
        responsibility: 'none',
        perPayerPoints: 0,
        totalPoints: 0,
        totalMoney: 0,
        summary: validationError,
      },
    };
  }

  const allTiles = [...concealed, ...melds.flatMap((m) => m.tiles)];
  const decompositions = enumerateDecompositions(concealed, melds, context.winTile);

  if (decompositions.length === 0) {
    return {
      isValidInput: true,
      canHu: false,
      meetsMinFan: false,
      isJiHu: false,
      totalFan: 0,
      minFanRequired: 3,
      fans: [],
      excludedFans: [],
      basePointsTotal: 0,
      finalPoints: 0,
      finalMoney: 0,
      settlement: {
        responsibility: 'none',
        perPayerPoints: 0,
        totalPoints: 0,
        totalMoney: 0,
        summary: '当前手牌未成胡牌型',
      },
    };
  }

  let bestEval = evaluateDecomposition(
    decompositions[0],
    allTiles,
    concealed,
    melds,
    context,
    options
  );
  let bestDecomp = decompositions[0];

  for (let i = 1; i < decompositions.length; i++) {
    const current = evaluateDecomposition(
      decompositions[i],
      allTiles,
      concealed,
      melds,
      context,
      options
    );
    if (current.totalFan > bestEval.totalFan) {
      bestEval = current;
      bestDecomp = decompositions[i];
    }
  }

  // Special check: 十三幺 can rob concealed kong; others only rob added kong (noted in UI, scoring still proceeds)
  const meetsMinFan = bestEval.isJiHu || bestEval.totalFan >= 3;
  const canHu = meetsMinFan;
  const { basePointsTotal, finalPoints, finalMoney, settlement } = buildSettlement(
    canHu,
    bestEval.totalFan,
    bestEval.isJiHu,
    context,
    options
  );

  return {
    isValidInput: true,
    canHu,
    meetsMinFan,
    isJiHu: bestEval.isJiHu,
    totalFan: bestEval.totalFan,
    minFanRequired: 3,
    fans: bestEval.fans,
    excludedFans: bestEval.excludedFans,
    decompositionKind: bestDecomp.kind,
    basePointsTotal,
    finalPoints,
    finalMoney,
    settlement,
  };
}
