import type { Meld, Tile, WinType } from './types';

export interface HandPreset {
  id: string;
  label: string;
  description: string;
  concealed: Tile[];
  melds: Meld[];
  winTile?: Tile;
  winType?: WinType;
  maCount?: number;
  basePoints?: number;
  pointValue?: number;
}

export const HAND_PRESETS: HandPreset[] = [
  {
    id: 'doc_money_case',
    label: '规则案例·混一色3码',
    description: '混一色 3 番 + 中 3 码：2点×3番×(3+1) = 24点（48元）',
    concealed: ['1m', '2m', '3m', '4m', '5m', '6m', '7m', '7m', 'E', 'E', 'E', 'S', 'S', '7m'],
    melds: [],
    winTile: '7m',
    winType: 'dianpao',
    maCount: 3,
    basePoints: 2,
    pointValue: 2,
  },
  {
    id: 'lv_yi_se',
    label: '绿一色含发（23番）',
    description: '23468条+发（另叠混一色 3 番共 23 番）',
    concealed: ['2s', '3s', '4s', '2s', '3s', '4s', '6s', '6s', '6s', '8s', '8s', 'F', 'F', 'F'],
    melds: [],
    winTile: '8s',
    winType: 'zimo',
    maCount: 2,
    basePoints: 2,
    pointValue: 2,
  },
  {
    id: 'hong_kong_que',
    label: '红孔雀（24番）',
    description: '一五七九条与红中，不叠碰碰胡与混一色',
    concealed: ['1s', '1s', '1s', '5s', '5s', '5s', '7s', '7s', '7s', '9s', '9s', 'C', 'C', 'C'],
    melds: [],
    winTile: '9s',
    winType: 'dianpao',
    maCount: 1,
    basePoints: 2,
    pointValue: 2,
  },
  {
    id: 'da_si_xi',
    label: '大四喜（24番）',
    description: '东南西北四组刻子，不叠碰碰胡、混一色',
    concealed: ['E', 'E', 'E', 'S', 'S', 'S', 'W', 'W', 'W', '2m', '2m'],
    melds: [{ type: 'pon', tiles: ['N', 'N', 'N'] }],
    winTile: '2m',
    winType: 'dianpao',
    maCount: 0,
    basePoints: 2,
    pointValue: 2,
  },
  {
    id: 'shi_san_fei',
    label: '十三飞（16番）',
    description: '十三幺听十三面，和哪张都算 16 番',
    concealed: ['1m', '9m', '1p', '9p', '1s', '9s', 'E', 'S', 'W', 'N', 'C', 'F', 'B', 'E'],
    melds: [],
    winTile: 'E',
    winType: 'zimo',
    maCount: 2,
    basePoints: 2,
    pointValue: 2,
  },
  {
    id: 'shi_ba_luo_han',
    label: '十八罗汉含2暗杠（36番）',
    description: '四个杠 32 番 + 2 暗杠另加 4 番，不叠碰碰胡、四暗刻',
    concealed: ['N', 'N'],
    melds: [
      { type: 'an_gang', tiles: ['1m', '1m', '1m', '1m'] },
      { type: 'an_gang', tiles: ['9p', '9p', '9p', '9p'] },
      { type: 'ming_gang', tiles: ['5s', '5s', '5s', '5s'] },
      { type: 'bu_gang', tiles: ['E', 'E', 'E', 'E'] },
    ],
    winTile: 'N',
    winType: 'zimo',
    maCount: 0,
    basePoints: 2,
    pointValue: 2,
  },
  {
    id: 'jiu_lian_bao_deng',
    label: '九莲宝灯（24番）',
    description: '同门 1112345678999 加任意一张，不叠加',
    concealed: ['1m', '1m', '1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m', '9m', '9m', '5m'],
    melds: [],
    winTile: '5m',
    winType: 'zimo',
    maCount: 0,
    basePoints: 2,
    pointValue: 2,
  },
];
