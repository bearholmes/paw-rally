export type PetKind = 'dog' | 'cat';

export type RoamerKind = 'gorani' | 'kickrani';

export type HazardSpriteKind = RoamerKind | 'duckMom' | 'duckling';

export type PetBreed =
  | 'minky'
  | 'mongsil'
  | 'sopung'
  | 'loopy'
  | 'corgi'
  | 'tuxedoCat'
  | 'shiba'
  | 'calicoCat'
  | 'golden'
  | 'cheeseCat'
  | 'bichon'
  | 'siameseCat'
  | 'husky'
  | 'russianBlue'
  | 'pug'
  | 'scottishFold';

export type RaceStatus = 'ready' | 'countdown' | 'running' | 'paused' | 'finished';

export type FlagColor = 'coral' | 'blue';

export interface ZoneInfo {
  at: number;
  name: string;
}

export interface RavineSplit {
  id: 'ravine';
  name: string;
  from: number;
  to: number;
  spread: number;
  entry: number;
  bend: number;
  gap: number;
  shortcut: -1;
}

export interface WorksiteSplit {
  id: 'worksite';
  name: string;
  from: number;
  to: number;
  spread: number;
  entry: number;
  bend: number;
  gap: number;
  shortcut: 1;
  ramp: number;
  ditchFrom: number;
  ditchTo: number;
}

export type SplitZone = RavineSplit | WorksiteSplit;

export interface PegObstacle {
  type: 'peg';
  lane: number;
  x: number;
  y: number;
  radius: number;
  color: FlagColor;
  reach: number;
}

export interface RockObstacle {
  type: 'rock';
  lane: number;
  x: number;
  y: number;
  radius: number;
  reach: number;
}

export interface BarrierObstacle {
  type: 'barrier';
  lane: number;
  x: number;
  y: number;
  length: number;
  angle: number;
  radius: number;
  reach: number;
}

export interface SnowballObstacle {
  type: 'snowball';
  x: number;
  y: number;
  radius: number;
  reach: number;
  travel: number;
  offset: number;
}

export interface RollingLogObstacle {
  type: 'log';
  x: number;
  y: number;
  length: number;
  radius: number;
  reach: number;
  period: number;
  offset: number;
  travel: number;
}

export interface CrossingObstacle {
  type: 'crossing';
  x: number;
  left: number;
  right: number;
  y: number;
  period: number;
  radius: number;
  reach: number;
  island: number;
}

export interface TramCrossingObstacle {
  type: 'tramCrossing';
  x: number;
  left: number;
  right: number;
  y: number;
  railY: number;
  period: number;
  radius: number;
  reach: number;
  tramLength: number;
  tramRadius: number;
  triggerY: number;
}

export interface BridgeGateObstacle {
  type: 'bridgeGate';
  x: number;
  y: number;
  post: number;
  closedTip: number;
  radius: number;
  reach: number;
  period: number;
}

export interface RoadTruckObstacle {
  type: 'truck';
  x: number;
  y: number;
  angle: number;
  length: number;
  radius: number;
  reach: number;
}

export interface RoundaboutObstacle {
  type: 'roundabout';
  x: number;
  y: number;
  outerRadius: number;
  islandRadius: number;
  length: number;
  radius: number;
  reach: number;
  angle: number;
  spin: number;
}

export interface DuckCrosswalkObstacle {
  type: 'duckCrosswalk';
  x: number;
  left: number;
  right: number;
  y: number;
  reach: number;
  triggerY: number;
  ducklingCount: number;
}

export interface RoamingHazard {
  type: RoamerKind;
  id: number;
  homeY: number;
  roamY: number;
  baseSpeed: number;
  aggroRadius: number;
  charging: boolean;
  chargeTargetId: number | null;
  chargeTimer: number;
  aggroCooldown: number;
  chargedTargets: Set<number>;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetVx: number;
  targetVy: number;
  heading: number;
  radius: number;
  decisionTimer: number;
  stridePhase: number;
}

export type Obstacle =
  | PegObstacle
  | RockObstacle
  | BarrierObstacle
  | SnowballObstacle
  | RollingLogObstacle
  | CrossingObstacle
  | TramCrossingObstacle
  | BridgeGateObstacle
  | RoadTruckObstacle
  | RoundaboutObstacle
  | DuckCrosswalkObstacle;

export type ImpactSource = Obstacle | RoamingHazard;

export type RaceEvent =
  | { type: 'roamerCharge'; kind: RoamerKind; x: number; y: number }
  | { type: 'speedBump'; x: number; y: number }
  | { type: 'skiJump'; x: number; y: number; power: number }
  | { type: 'gorgeDrop'; x: number; y: number };

export type RaceEventCallback = (event: RaceEvent) => void;

export interface Racer {
  id: number;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  pet: PetKind;
  breed: PetBreed;
  heading: number;
  time: number | null;
  finishIndex: number;
  impact: number;
  highY: number;
  advancedAt: number;
  split: SplitZone | null;
  side: -1 | 0 | 1;
  lift: number;
  liftSpeed: number;
  jumped: boolean;
  gorgeJumped: boolean;
  clearedGorge: boolean;
  inGorge: boolean;
}

export interface RaceState {
  state: RaceStatus;
  racers: Racer[];
  arrivals: Racer[];
  time: number;
  phase: number;
  leader: Racer | null;
  countdownLeft: number;
  accumulator: number;
  farthest: number;
  tramTriggerTime: number | null;
  duckTriggerTime: number | null;
  roamers: RoamingHazard[];
}

export interface CanvasSize {
  width: number;
  height: number;
  ratio: number;
}

export interface ViewState extends CanvasSize {
  scale: number;
  baseScale: number;
  left: number;
  camera: number;
}

export interface RankingEntry {
  id: number;
  name: string;
  pet: PetKind;
  breed: PetBreed;
  color: string;
  position: number | null;
  isLeading: boolean;
  isMovingUp: boolean;
  isFinished: boolean;
  metaText: string;
}

export interface ChampionSummary {
  name: string;
  pet: PetKind;
  breed: PetBreed;
  color: string;
  time: number;
  totalRacers: number;
}

export interface RaceHudSnapshot {
  status: RaceStatus;
  zoneIndex: number;
  progress: number;
  clockSeconds: number;
  countdownDigit: string | null;
  rankings: RankingEntry[];
  finishedCount: number;
  totalCount: number;
  champion: ChampionSummary | null;
  showPodium: boolean;
  isInspecting: boolean;
  soundOn: boolean;
}

export type ImpactCallback = (racer: Racer, source: ImpactSource, strength: number) => void;
