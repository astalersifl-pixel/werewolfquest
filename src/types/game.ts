export type Role = 'adventurer' | 'werewolf' | 'accomplice' | 'vampire';

export type StartingTrait =
  | 'normal'
  | 'demon_possessed'
  | 'good_person'
  | 'fallen_dark'
  | 'addict';

export type AdventurerTrait = StartingTrait | 'elder';

export type ItemId =
  | 'hand_axe'
  | 'light_bow'
  | 'smoke_bomb'
  | 'super_potion'
  | 'holy_cross';

export interface InventoryItem {
  uid: string;
  id: ItemId;
  uses?: number; // Used for light_bow (starts at 2)
}

export type GameMode = 'solo' | 'pass_and_play' | 'online';

export type PhaseType = 'NIGHT' | 'DAY';

export type ScreenState = 'TITLE_MENU' | 'GOOD_PERSON_SETUP' | 'PASS_PRIVACY' | 'PLAYING' | 'GAME_OVER';

export interface TraitOption {
  enabled: boolean;
  weight: number;
}

export type TraitConfig = Record<StartingTrait, TraitOption>;

export const DEFAULT_TRAIT_CONFIG: TraitConfig = {
  normal: { enabled: true, weight: 80 },
  demon_possessed: { enabled: true, weight: 20 },
  good_person: { enabled: false, weight: 0 },
  fallen_dark: { enabled: false, weight: 0 },
  addict: { enabled: false, weight: 0 },
};

export interface PendingIntel {
  id: string;
  type: 'investigate' | 'grave_rob';
  targetId: string;
  targetName: string;
  deliverOnCycle: number;
  deliverOnNightTurn: number; // Always delivered at start of a NIGHT turn
}

export interface IntelRecord {
  id: string;
  cycle: number;
  phaseLabel: string;
  type: 'investigate' | 'accomplice_eye' | 'grave_rob';
  targetId: string;
  targetName: string;
  resultText: string;
}

export interface Player {
  id: string;
  name: string;
  isHuman: boolean;
  connected?: boolean;
  role: Role;
  trait: AdventurerTrait | null; // Only for adventurer
  alive: boolean;
  money: number;
  inventory: InventoryItem[];
  wounded: boolean; // From 光の弓矢 (2nd hit kills)
  goodPersonTargetId?: string | null; // Who お人よし gave $1 to
  pendingIntel: PendingIntel[];
  intelHistory: IntelRecord[];
  privateNotices: string[];
  deathReason?: string;
  deathCycle?: number;
  deathPhaseLabel?: string;
}

export interface LogEntry {
  id: string;
  cycle: number;
  phaseLabel: string;
  kind: 'system' | 'action' | 'combat' | 'death' | 'chat';
  speakerName?: string;
  speakerId?: string;
  text: string;
}

export interface RoleConfig {
  adventurer: number;
  werewolf: number;
  accomplice: number;
  vampire: number;
}

export type InformantActionType = 'investigate' | 'accomplice_eye' | 'grave_rob';

export interface PriceConfig {
  items: Record<ItemId, number>;
  informant: Record<InformantActionType, number>;
}

export const DEFAULT_PRICE_CONFIG: PriceConfig = {
  items: {
    hand_axe: 3,
    light_bow: 3,
    smoke_bomb: 2,
    super_potion: 2,
    holy_cross: 2,
  },
  informant: {
    investigate: 5,
    accomplice_eye: 2,
    grave_rob: 3,
  },
};

export const INFORMANT_LABELS: Record<InformantActionType, string> = {
  investigate: '情報収集',
  accomplice_eye: '共犯者の目',
  grave_rob: '墓荒らし',
};

export interface GameSettings {
  mode: GameMode;
  playerNames: string[];
  roles: RoleConfig;
  traitConfig: TraitConfig;
  priceConfig?: PriceConfig;
  startPhase: PhaseType;
  dayDurationSec?: number;
}

export type WinnerFaction = 'adventurer' | 'werewolf' | 'vampire' | 'fallen_dark';

export interface WinnerInfo {
  faction: WinnerFaction;
  title: string;
  subtitle: string;
  winnerIds: string[];
}

export type QueuedAction =
  | { kind: 'none' }
  | { kind: 'workPick'; cardIndex: number; amount: number }
  | { kind: 'buyItem'; itemId: ItemId }
  | {
      kind: 'informant';
      infType: 'investigate' | 'accomplice_eye' | 'grave_rob';
      targetId?: string;
    }
  | { kind: 'useItem'; itemUid: string; targetId?: string }
  | { kind: 'transferItem'; itemUid: string; targetId: string };

export interface GameState {
  screen: ScreenState;
  settings: GameSettings;
  cycle: number;
  phase: PhaseType;
  nightTurn: 1 | 2 | 3;
  dayEndsAt?: number | null; // Epoch ms when Day discussion auto-advances to Night
  serverNow?: number; // Server timestamp for clock-skew-free countdown sync
  globalSmokeTurns: number; // Global smoke effect duration in phase-turns (2 turns when triggered)
  players: Player[];
  turnOrder: string[]; // Alive human player IDs (used for pass-and-play stepping)
  activeTurnIndex: number;
  pendingActions: Record<string, QueuedAction>; // Player ID -> queued action for current turn
  readyPlayerIds: string[]; // Alive player IDs who confirmed "選択終了"
  lastResolutionTurn: number; // Increments each time simultaneous actions resolve
  lastDeathCount: number; // Deaths caused in the most recent resolution
  goodPersonQueue: string[]; // Human お人よし players choosing a $1 recipient at game start
  logs: LogEntry[];
  winner: WinnerInfo | null;
  actionUsedThisTurn: boolean;
  lastActionSummary: string | null;
  viewerPlayerId?: string; // Set by server for online mode
  knownWerewolfIds?: string[]; // Set by server when viewer is a werewolf
}

export interface RoomSummary {
  roomNumber: string;
  hostName: string;
  status: 'LOBBY' | 'PLAYING' | 'GAME_OVER';
  playerCount: number;
  maxPlayers: number;
  roles: RoleConfig;
  startPhase: PhaseType;
}

export interface LobbyPlayer {
  name: string;
  connected: boolean;
  isHost: boolean;
}

export interface OnlineRoomLobby {
  roomNumber: string;
  hostName: string;
  status: 'LOBBY' | 'PLAYING' | 'GAME_OVER';
  maxPlayers: number;
  roles: RoleConfig;
  traitConfig: TraitConfig;
  priceConfig?: PriceConfig;
  startPhase: PhaseType;
  dayDurationSec?: number;
  players: LobbyPlayer[];
  myName: string;
  isHost: boolean;
}

export interface VoicePeerInfo {
  playerName: string;
  muted: boolean;
  speaking: boolean;
}

export type VoiceSignalPayload =
  | { kind: 'offer'; sdp: RTCSessionDescriptionInit }
  | { kind: 'answer'; sdp: RTCSessionDescriptionInit }
  | { kind: 'ice'; candidate: RTCIceCandidateInit };

export interface ItemMetadata {
  id: ItemId;
  name: string;
  price: number;
  summary: string;
  detail: string;
  buyRule: string;
  usableInDay: boolean;
  usableInNight: boolean;
  requiresTarget: boolean;
}

export const ITEM_CATALOG: Record<ItemId, ItemMetadata> = {
  hand_axe: {
    id: 'hand_axe',
    name: '手斧',
    price: 3,
    summary: '相手を一撃で倒す',
    detail: '人狼と共犯者のみ購入可能だが、使用できるのは人狼のみ。使用すると消滅する。',
    buyRule: '人狼・共犯者のみ購入可 / 人狼のみ使用可',
    usableInDay: true,
    usableInNight: true,
    requiresTarget: true,
  },
  light_bow: {
    id: 'light_bow',
    name: '光の弓矢',
    price: 3,
    summary: '矢2本・2発で討伐',
    detail: '全員購入可能。矢は2本あり、1発目で傷を負わせ、2発目で倒す。矢が尽きると消滅する。',
    buyRule: '全員購入・使用可（矢2本）',
    usableInDay: true,
    usableInNight: true,
    requiresTarget: true,
  },
  smoke_bomb: {
    id: 'smoke_bomb',
    name: '煙玉',
    price: 2,
    summary: '全体の手斧・弓矢の命中率を10%に（2ターン継続）',
    detail: '辺り全体を煙幕で包み、2ターンの間、手斧・光の弓矢の命中率を10%にする。',
    buyRule: '全員購入・使用可',
    usableInDay: true,
    usableInNight: true,
    requiresTarget: false,
  },
  super_potion: {
    id: 'super_potion',
    name: '超回復薬',
    price: 2,
    summary: '購入時に即発動・傷を治す',
    detail: '夜店で購入すると即座に発動し、自分が光の弓矢で負った傷を完全に治療する（所持品には残らない）。',
    buyRule: '全員購入可（購入時に即発動）',
    usableInDay: false,
    usableInNight: false,
    requiresTarget: false,
  },
  holy_cross: {
    id: 'holy_cross',
    name: '聖なる十字架',
    price: 2,
    summary: '吸血鬼を一撃で討伐（昼限定）',
    detail: '昼のターンのみ使用可能。対象が吸血鬼なら一撃で倒す。それ以外には効果がなく消滅する。',
    buyRule: '昼のターンのみ使用可',
    usableInDay: true,
    usableInNight: false,
    requiresTarget: true,
  },
};

export const ROLE_LABELS: Record<Role, string> = {
  adventurer: '冒険者',
  werewolf: '人狼',
  accomplice: '共犯者',
  vampire: '吸血鬼',
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  adventurer: 'すべての人狼を討伐すれば勝利。開始時にランダムで特性が付与される。',
  werewolf: 'すべての冒険者を倒せば勝利。仲間を把握でき、夜店で手斧を購入・使用できる。',
  accomplice: '人狼サイドの勝利で自分も勝利。人狼が誰かは分からない。情報収集では「冒険者」と出る。',
  vampire: '勝負終了時に生存していれば単独勝利。夜のターンは無敵だが、昼の聖なる十字架で一撃死。情報収集では「人狼」と出る。',
};

export const TRAIT_LABELS: Record<AdventurerTrait, string> = {
  normal: '一般冒険者',
  demon_possessed: '狼憑き',
  good_person: 'お人よし',
  fallen_dark: '道化師（てるてる）',
  addict: '中毒者',
  elder: '老人',
};

export const TRAIT_DESCRIPTIONS: Record<AdventurerTrait, string> = {
  normal: '特別な特性はない。',
  demon_possessed:
    '情報収集で「人狼」と判定されてしまう。自分にも特性が分からず「一般冒険者」として表示される。',
  good_person: '自分以外の誰かに1ドルを渡す。',
  fallen_dark: '自分が死亡した瞬間、即座に単独勝利となる。',
  addict: '仕事で出るカードがすべて3ドルになるが、光の弓矢が買えない。3日目の昼に老人へ変化する。',
  elder: '夜は仕事不可。夜1ターン目は情報屋を無料で利用でき、夜2・3ターン目はスキップのみ可能。',
};

export function getVisibleSelfTrait(
  trait: AdventurerTrait | null | undefined
): AdventurerTrait | null {
  if (!trait) return null;
  return trait === 'demon_possessed' ? 'normal' : trait;
}

export const WORK_REWARDS: Record<Role, [number, number, number]> = {
  adventurer: [1, 2, 3],
  werewolf: [1, 2, 3],
  accomplice: [1, 2, 3],
  vampire: [1, 2, 3],
};
