import type { LevelDefinition, RescueCounts, TargetType } from './types';

export const TARGET_META: Record<TargetType, { name: string; score: number; hoistTime: number; weight: number; color: number }> = {
  human: { name: '受困群众', score: 1200, hoistTime: 1.5, weight: 1.1, color: 0xff6b47 },
  pet: { name: '宠物', score: 500, hoistTime: 0.9, weight: 0.45, color: 0x4fd6ff },
  livestock: { name: '牲畜', score: 800, hoistTime: 2.0, weight: 1.5, color: 0xffc857 },
};

export const LEVELS: readonly LevelDefinition[] = [
  {
    id: 'flood',
    order: 1,
    code: 'FLOOD-01',
    name: '洪峰孤岛',
    shortName: '洪灾',
    location: '黔东南 · 清水河谷',
    description: '洪水围困村庄，冲锋舟无法靠近，部分房屋又存在倒塌风险。重载运载无人机被用于紧急避险转移。',
    objective: '严格控制飞行高度、避开屋顶与树冠，将受困目标逐一转移至黄色安全区。',
    hazard: '载人吊运仅属紧急救援中的特殊操作；水面参照物稀少，必须保持低空并避开障碍。',
    weather: '小雨 · 东南风 3级',
    accent: '#55d6ff',
    accentRgb: '85, 214, 255',
    sky: '#7799ab',
    fog: '#a7bac0',
    ground: '#164b58',
    timeLimit: 210,
    wind: [2.8, -1.0],
    safeZone: [0, 48],
    start: [0, 4.2, 42],
    targets: [
      { type: 'human', position: [-26, 8], label: '屋顶上的村民' },
      { type: 'pet', position: [18, -5], label: '被困的牧羊犬' },
      { type: 'human', position: [25, -34], label: '树旁的老人' },
      { type: 'livestock', position: [-30, -48], label: '高地上的山羊' },
      { type: 'pet', position: [5, -68], label: '木棚上的猫' },
    ],
    route: [
      [-12, 5, 27],
      [-31, 5, -8],
      [-8, 4, -33],
      [27, 5, -48],
      [9, 4, -73],
    ],
    obstacles: [
      { kind: 'building', position: [-26, 8], size: [12, 4.5, 10], rotation: 0.18 },
      { kind: 'building', position: [9, -18], size: [10, 3.8, 8], rotation: -0.4 },
      { kind: 'building', position: [5, -68], size: [9, 3.2, 7], rotation: 0.2 },
      { kind: 'tree', position: [31, -34], size: [4, 10, 4] },
      { kind: 'tree', position: [-7, -45], size: [4, 12, 4] },
      { kind: 'tower', position: [40, 7], size: [3, 18, 3] },
    ],
  },
  {
    id: 'storm',
    order: 2,
    code: 'STORM-02',
    name: '风眼搜救',
    shortName: '暴风雨',
    location: '浙南 · 临海公路',
    description: '台风外围扫过山区，通信中断，多处临时避险点等待物资与转运。',
    objective: '在阵风中保持姿态，完成全部吊运，并穿过通信校准航点。',
    hazard: '横风会持续推离航线；高空风力更强，低空飞行更稳定。',
    weather: '暴雨 · 西风 7级',
    accent: '#a9ff68',
    accentRgb: '169, 255, 104',
    sky: '#263844',
    fog: '#45545a',
    ground: '#253c35',
    timeLimit: 220,
    wind: [10.5, 2.1],
    safeZone: [-2, 48],
    start: [-2, 4.2, 42],
    targets: [
      { type: 'human', position: [-33, 5], label: '路边的伤员' },
      { type: 'pet', position: [24, -8], label: '排水沟旁的小狗' },
      { type: 'human', position: [35, -39], label: '失联的护林员' },
      { type: 'human', position: [-16, -52], label: '避雨棚中的居民' },
      { type: 'livestock', position: [12, -72], label: '山坡上的牛犊' },
    ],
    route: [
      [17, 4, 25],
      [34, 4, -3],
      [10, 4, -27],
      [-24, 4, -41],
      [1, 4, -68],
    ],
    obstacles: [
      { kind: 'tree', position: [-22, 15], size: [4, 14, 4], rotation: 0.3 },
      { kind: 'tree', position: [18, 1], size: [4, 12, 4], rotation: -0.35 },
      { kind: 'tree', position: [-1, -25], size: [5, 15, 5], rotation: 0.42 },
      { kind: 'tree', position: [31, -39], size: [4, 12, 4], rotation: -0.25 },
      { kind: 'tower', position: [-38, -31], size: [3, 22, 3] },
      { kind: 'building', position: [-16, -52], size: [12, 3.6, 8], rotation: -0.1 },
    ],
  },
  {
    id: 'earthquake',
    order: 3,
    code: 'QUAKE-03',
    name: '震后生命线',
    shortName: '地震',
    location: '川西 · 山谷集镇',
    description: '余震后的道路被落石切断，无人机成为抵达废墟深处最快的救援力量。',
    objective: '避开断墙与通信塔，将所有生命信号转移至应急医疗点。',
    hazard: '废墟上方气流紊乱；低空捷径更快，但要避开裸露钢筋与断墙。',
    weather: '扬尘 · 北风 2级',
    accent: '#ffb85c',
    accentRgb: '255, 184, 92',
    sky: '#a79582',
    fog: '#c5b39a',
    ground: '#65594c',
    timeLimit: 230,
    wind: [-1.8, 2.4],
    safeZone: [0, 48],
    start: [0, 4.2, 42],
    targets: [
      { type: 'human', position: [-28, 8], label: '断墙旁的居民' },
      { type: 'pet', position: [25, -9], label: '瓦砾中的搜救犬' },
      { type: 'human', position: [-8, -31], label: '广场上的伤员' },
      { type: 'human', position: [33, -52], label: '屋顶的学生' },
      { type: 'livestock', position: [-24, -70], label: '被围困的牦牛' },
    ],
    route: [
      [-18, 4, 25],
      [-34, 5, -3],
      [-7, 4, -29],
      [26, 5, -42],
      [-7, 4, -72],
    ],
    obstacles: [
      { kind: 'rubble', position: [-28, 8], size: [12, 4, 10], rotation: 0.32 },
      { kind: 'rubble', position: [13, 13], size: [14, 6, 9], rotation: -0.22 },
      { kind: 'building', position: [32, -18], size: [11, 12, 9], rotation: 0.08 },
      { kind: 'rubble', position: [-8, -31], size: [9, 3, 8], rotation: -0.42 },
      { kind: 'building', position: [33, -52], size: [12, 5, 10], rotation: 0.2 },
      { kind: 'tower', position: [-35, -47], size: [3, 17, 3] },
    ],
  },
] as const;

export function countTargets(level: LevelDefinition): RescueCounts {
  return level.targets.reduce<RescueCounts>(
    (counts, target) => {
      counts[target.type] += 1;
      return counts;
    },
    { human: 0, pet: 0, livestock: 0 },
  );
}

export function getLevel(id: string): LevelDefinition {
  return LEVELS.find((level) => level.id === id) ?? LEVELS[0]!;
}
