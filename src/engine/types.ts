export type Suit = 'm' | 'p' | 's' | 'z';

export type Tile =
  | '1m' | '2m' | '3m' | '4m' | '5m' | '6m' | '7m' | '8m' | '9m'
  | '1p' | '2p' | '3p' | '4p' | '5p' | '6p' | '7p' | '8p' | '9p'
  | '1s' | '2s' | '3s' | '4s' | '5s' | '6s' | '7s' | '8s' | '9s'
  | 'E' | 'S' | 'W' | 'N' | 'C' | 'F' | 'B';

export type MeldType = 'chi' | 'pon' | 'ming_gang' | 'bu_gang' | 'an_gang';

export interface Meld {
  type: MeldType;
  tiles: Tile[];
}

export type WinType = 'zimo' | 'dianpao' | 'qiang_gang';

export type SeatRelation = 'dealer' | 'next' | 'opposite' | 'prev';

export interface WinContext {
  winType: WinType;
  winTile?: Tile;
  winnerSeat?: SeatRelation;
  dealerStreak?: number;
  isGangKai: boolean;
  isDianGangKai: boolean;
  isHaiLao: boolean;
  isTianHu: boolean;
  isDiHu: boolean;
  isTwelveMeldBaoTriggered: boolean;
  basePoints: number;
  pointValue: number;
  maCount: number;
}

export interface RuleOptions {
  /** 十二张落地包三家（默认开） */
  twelveMeldBao: boolean;
  /** 门清 +1 番（默认关） */
  menQingBonus: boolean;
  /** 海捞 +1 番（默认关） */
  haiLaoBonus: boolean;
  /** 杠开 +1 番（默认开） */
  gangKaiBonus: boolean;
  /** 允许鸡胡自摸 1 番（默认关，标准为 3 番起胡） */
  allowJiHu: boolean;
}

export interface HandInput {
  concealed: Tile[];
  melds: Meld[];
  context: WinContext;
  options: RuleOptions;
}

export interface FanItem {
  id: string;
  name: string;
  fan: number;
  note?: string;
}

export interface ExcludedFanItem {
  id: string;
  name: string;
  fan: number;
  reason: string;
}

export type DecompositionKind = 'standard' | 'seven_pairs' | 'thirteen_orphans';

export interface StandardSet {
  kind: 'chi' | 'pon' | 'gang';
  tiles: Tile[];
  concealed: boolean;
  meldType?: MeldType;
}

export interface Decomposition {
  kind: DecompositionKind;
  sets: StandardSet[];
  pair?: Tile;
  pairs?: Array<{ tile: Tile; count: 2 | 4 }>;
  /** True when winTile is the duplicated tile in Thirteen Orphans (十三飞) */
  thirteenWaitAll?: boolean;
}

export interface SettlementInfo {
  responsibility: 'zimo_each' | 'dianpao_single' | 'bao_san_jia' | 'none';
  baoReason?: string;
  perPayerPoints: number;
  totalPoints: number;
  totalMoney: number;
  summary: string;
}

export interface ScoreResult {
  isValidInput: boolean;
  validationError?: string;
  canHu: boolean;
  meetsMinFan: boolean;
  isJiHu: boolean;
  totalFan: number;
  minFanRequired: number;
  fans: FanItem[];
  excludedFans: ExcludedFanItem[];
  decompositionKind?: DecompositionKind;
  basePointsTotal: number;
  finalPoints: number;
  finalMoney: number;
  settlement: SettlementInfo;
}
