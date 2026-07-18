import type { Vector2, Vector3 } from 'three';

export type DisasterType = 'flood' | 'storm' | 'earthquake';
export type TargetType = 'human' | 'pet' | 'livestock';
export type MissionPhase = 'briefing' | 'running' | 'paused' | 'complete' | 'failed';

export interface TargetDefinition {
  type: TargetType;
  position: readonly [number, number];
  label: string;
}

export interface ObstacleDefinition {
  kind: 'building' | 'tree' | 'rubble' | 'tower';
  position: readonly [number, number];
  size: readonly [number, number, number];
  rotation?: number;
}

export interface LevelDefinition {
  id: DisasterType;
  order: number;
  code: string;
  name: string;
  shortName: string;
  location: string;
  description: string;
  objective: string;
  hazard: string;
  weather: string;
  accent: string;
  accentRgb: string;
  sky: string;
  fog: string;
  ground: string;
  timeLimit: number;
  wind: readonly [number, number];
  safeZone: readonly [number, number];
  start: readonly [number, number, number];
  targets: readonly TargetDefinition[];
  route: readonly (readonly [number, number, number])[];
  obstacles: readonly ObstacleDefinition[];
}

export interface ControlState {
  throttle: number;
  yaw: number;
  pitch: number;
  roll: number;
  hoist: boolean;
}

export interface RescueCounts {
  human: number;
  pet: number;
  livestock: number;
}

export interface MissionBreakdown {
  rescue: number;
  route: number;
  lowAltitude: number;
  battery: number;
  penalties: number;
  total: number;
}

export interface MissionResult {
  level: LevelDefinition;
  success: boolean;
  score: number;
  grade: 'S' | 'A' | 'B' | 'C';
  rescued: RescueCounts;
  totalTargets: RescueCounts;
  routeCompleted: number;
  routeTotal: number;
  lowAltitudeSeconds: number;
  battery: number;
  elapsed: number;
  breakdown: MissionBreakdown;
}

export interface Telemetry {
  phase: MissionPhase;
  level: LevelDefinition;
  score: number;
  battery: number;
  timeRemaining: number;
  altitude: number;
  speed: number;
  heading: number;
  windSpeed: number;
  lowAltitudeSeconds: number;
  routeIndex: number;
  routeTotal: number;
  rescued: RescueCounts;
  totalTargets: RescueCounts;
  carrying: TargetType | null;
  carryingLabel: string | null;
  nearbyLabel: string | null;
  rescueProgress: number;
  prompt: string;
  warning: string | null;
  dronePosition: Vector3;
  safeZone: Vector2;
  targetPositions: Array<{ position: Vector2; type: TargetType; delivered: boolean }>;
  routePositions: Vector2[];
}

export interface GameCallbacks {
  onTelemetry: (telemetry: Telemetry) => void;
  onToast: (message: string, tone?: 'good' | 'warn' | 'info') => void;
  onMissionEnd: (result: MissionResult) => void;
}
