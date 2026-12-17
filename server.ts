import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import {
  DEFAULT_PRICE_CONFIG,
  DEFAULT_TRAIT_CONFIG,
  type GameSettings,
  type GameState,
  type InformantActionType,
  type ItemId,
  type LobbyPlayer,
  type OnlineRoomLobby,
  type PhaseType,
  type PriceConfig,
  type RoleConfig,
  type RoomSummary,
  type StartingTrait,
  type TraitConfig,
  type VoicePeerInfo,
} from './src/types/game.ts';
import {
  addChatMessage,
  applyGoodPersonGift,
  clearPlayerAction,
  createInitialGameState,
  describeQueuedAction,
  getShuffledWorkCards,
  queuePlayerAction,
} from './src/engine/gameLogic.ts';
import {
  forceTransitionDayToNight,
  markPlayerEndSelection,
  runCpuOnlySimultaneousTurn,
} from './src/engine/turnResolver.ts';
import { applyCpuDayChats } from './src/engine/aiAgent.ts';

interface RoomClientMeta {
  playerName: string;
  voiceJoined: boolean;
  voiceMuted: boolean;
  voiceSpeaking: boolean;
}

interface ServerRoom {
  roomNumber: string;
  passcodeSalt: string;
  passcodeHash: string;
  hostName: string;
  maxPlayers: number;
  roles: RoleConfig;
  traitConfig: TraitConfig;
  priceConfig: PriceConfig;
  startPhase: PhaseType;
  dayDurationSec: number;
  status: 'LOBBY' | 'PLAYING' | 'GAME_OVER';
  lobbyPlayers: LobbyPlayer[];
  gameState: GameState | null;
  clients: Map<WebSocket, RoomClientMeta>;
  cpuTimer: ReturnType<typeof setTimeout> | null;
  dayTimer: ReturnType<typeof setTimeout> | null;
  updatedAt: number;
}

const rooms = new Map<string, ServerRoom>();
const failedAuthTracker = new Map<string, { count: number; lockedUntil: number }>();
let roomCounter = 0;

const CPU_POOL = [
  'アレン',
  'セリア',
  'ガルド',
  'リリス',
  'バルド',
  'ノア',
  'エレナ',
  'ダイン',
  'ミア',
  'レオン',
];

function generateRoomNumber(): string {
  for (let i = 0; i < 999; i += 1) {
    roomCounter = (roomCounter % 99) + 1;
    const candidate = String(roomCounter).padStart(2, '0');
    if (!rooms.has(candidate)) return candidate;
  }
  return String(Date.now() % 1000).padStart(3, '0');
}

function normalizeRoomNumber(input: unknown): string {
  if (typeof input !== 'string') return '';
  const digits = input.trim().replace(/\D/g, '');
  if (!digits) return '';
  return digits.length === 1 ? digits.padStart(2, '0') : digits;
}

function sanitizeTraitConfig(raw: unknown): TraitConfig {
  if (!raw || typeof raw !== 'object') return structuredClone(DEFAULT_TRAIT_CONFIG);
  const obj = raw as Record<string, { enabled?: unknown; weight?: unknown }>;
  const keys: StartingTrait[] = [
    'normal',
    'demon_possessed',
    'good_person',
    'fallen_dark',
    'addict',
  ];
  const result = structuredClone(DEFAULT_TRAIT_CONFIG);
  let enabledCount = 0;
  for (const k of keys) {
    const entry = obj[k];
    if (entry && typeof entry === 'object') {
      const enabled = Boolean(entry.enabled);
      const rawWeight = Number(entry.weight);
      const weight = Number.isFinite(rawWeight) ? Math.max(0, Math.min(1000, Math.round(rawWeight))) : result[k].weight;
      result[k] = { enabled, weight };
      if (enabled && weight > 0) enabledCount += 1;
    }
  }
  if (enabledCount === 0) {
    result.normal = { enabled: true, weight: 100 };
  }
  return result;
}

function sanitizePriceConfig(raw: unknown): PriceConfig {
  const result: PriceConfig = structuredClone(DEFAULT_PRICE_CONFIG);
  if (!raw || typeof raw !== 'object') return result;
  const obj = raw as {
    items?: Record<string, unknown>;
    informant?: Record<string, unknown>;
  };
  const clampPrice = (val: unknown, fallback: number): number => {
    const num = Number(val);
    if (!Number.isFinite(num)) return fallback;
    return Math.max(0, Math.min(99, Math.round(num)));
  };
  if (obj.items && typeof obj.items === 'object') {
    for (const k of Object.keys(result.items) as ItemId[]) {
      if (k in obj.items) {
        result.items[k] = clampPrice(obj.items[k], result.items[k]);
      }
    }
  }
  if (obj.informant && typeof obj.informant === 'object') {
    for (const k of Object.keys(result.informant) as InformantActionType[]) {
      if (k in obj.informant) {
        result.informant[k] = clampPrice(obj.informant[k], result.informant[k]);
      }
    }
  }
  return result;
}

function sanitizeDayDurationSec(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return 90;
  return Math.max(30, Math.min(300, Math.round(num)));
}

function hashPasscode(passcode: string, salt: string): string {
  return crypto.scryptSync(passcode, salt, 32).toString('hex');
}

function verifyPasscode(room: ServerRoom, passcode: string): boolean {
  const candidate = Buffer.from(hashPasscode(passcode, room.passcodeSalt), 'hex');
  const expected = Buffer.from(room.passcodeHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function isValidPasscode(code: unknown): code is string {
  return typeof code === 'string' && /^\d{3}$/.test(code);
}

function isValidName(name: unknown): name is string {
  return typeof name === 'string' && name.trim().length >= 1 && name.trim().length <= 14;
}

function checkRateLimit(key: string): { allowed: boolean; message?: string } {
  const now = Date.now();
  const rec = failedAuthTracker.get(key);
  if (!rec) return { allowed: true };
  if (rec.lockedUntil > now) {
    return {
      allowed: false,
      message: 'パスワードの入力試行が多すぎます。30秒後に再試行してください。',
    };
  }
  if (now - rec.lockedUntil > 120_000 && rec.count >= 8) {
    failedAuthTracker.delete(key);
  }
  return { allowed: true };
}

function recordFailedAuth(key: string): void {
  const now = Date.now();
  const rec = failedAuthTracker.get(key) ?? { count: 0, lockedUntil: 0 };
  rec.count += 1;
  if (rec.count >= 8) {
    rec.lockedUntil = now + 30_000;
  }
  failedAuthTracker.set(key, rec);
}

function clearFailedAuth(key: string): void {
  failedAuthTracker.delete(key);
}

function sanitizeStateForPlayer(state: GameState, viewerId: string): GameState {
  const serverNow = Date.now();
  if (state.screen === 'GAME_OVER') {
    return {
      ...state,
      serverNow,
      viewerPlayerId: viewerId,
    };
  }

  const viewer = state.players.find((p) => p.id === viewerId);
  const knownWerewolfIds =
    viewer?.role === 'werewolf'
      ? state.players.filter((p) => p.role === 'werewolf').map((p) => p.id)
      : [];

  const viewerAction = state.pendingActions?.[viewerId];
  const viewerActionSummary =
    viewerAction && viewerAction.kind !== 'none'
      ? `予約中：${describeQueuedAction(state, viewerId, viewerAction)}`
      : null;

  return {
    ...state,
    serverNow,
    viewerPlayerId: viewerId,
    knownWerewolfIds,
    pendingActions: viewerAction ? { [viewerId]: viewerAction } : {},
    actionUsedThisTurn: Boolean(viewerAction && viewerAction.kind !== 'none'),
    lastActionSummary: viewerActionSummary,
    players: state.players.map((p) => {
      if (p.id === viewerId) {
        if (p.role === 'adventurer' && p.trait === 'demon_possessed') {
          return { ...p, trait: 'normal' };
        }
        return p;
      }
      return {
        ...p,
        role: 'adventurer',
        trait: null,
        money: 0,
        wounded: false,
        inventory: [],
        pendingIntel: [],
        intelHistory: [],
        privateNotices: [],
        goodPersonTargetId: null,
      };
    }),
  };
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function buildLobbyForPlayer(room: ServerRoom, playerName: string): OnlineRoomLobby {
  return {
    roomNumber: room.roomNumber,
    hostName: room.hostName,
    status: room.status,
    maxPlayers: room.maxPlayers,
    roles: room.roles,
    traitConfig: room.traitConfig,
    priceConfig: room.priceConfig,
    startPhase: room.startPhase,
    dayDurationSec: room.dayDurationSec,
    players: room.lobbyPlayers.map((p) => ({ ...p })),
    myName: playerName,
    isHost: room.hostName === playerName,
  };
}

function broadcastLobby(room: ServerRoom): void {
  for (const [ws, meta] of room.clients.entries()) {
    sendJson(ws, {
      type: 'room:lobby',
      lobby: buildLobbyForPlayer(room, meta.playerName),
    });
  }
}

function isLivingLockedInNight(room: ServerRoom, playerName: string): boolean {
  if (room.status !== 'PLAYING' || !room.gameState || room.gameState.winner) return false;
  if (room.gameState.phase !== 'NIGHT') return false;
  const gp = room.gameState.players.find((p) => p.name === playerName && p.isHuman);
  return Boolean(gp && gp.alive);
}

function getVoicePeersForViewer(room: ServerRoom, viewerName: string): VoicePeerInfo[] {
  const viewerPlayer =
    room.status === 'PLAYING' && room.gameState && !room.gameState.winner
      ? room.gameState.players.find((p) => p.name === viewerName && p.isHuman)
      : undefined;
  const viewerIsLivingInMatch = Boolean(viewerPlayer && viewerPlayer.alive);

  const byName = new Map<string, VoicePeerInfo>();
  for (const meta of room.clients.values()) {
    if (!meta.voiceJoined) continue;
    const lockedNight = isLivingLockedInNight(room, meta.playerName);
    const peerPlayer =
      room.status === 'PLAYING' && room.gameState && !room.gameState.winner
        ? room.gameState.players.find((p) => p.name === meta.playerName && p.isHuman)
        : undefined;
    const hideDeadActivityFromLiving = viewerIsLivingInMatch && peerPlayer && !peerPlayer.alive;

    const muted = lockedNight || hideDeadActivityFromLiving ? true : meta.voiceMuted;
    const speaking = lockedNight || hideDeadActivityFromLiving ? false : meta.voiceSpeaking && !muted;

    const existing = byName.get(meta.playerName);
    if (!existing) {
      byName.set(meta.playerName, {
        playerName: meta.playerName,
        muted,
        speaking,
      });
    } else {
      existing.muted = existing.muted && muted;
      existing.speaking = existing.speaking || speaking;
    }
  }
  return Array.from(byName.values());
}

function broadcastVoicePeers(room: ServerRoom): void {
  for (const [ws, meta] of room.clients.entries()) {
    sendJson(ws, {
      type: 'voice:peers',
      peers: getVoicePeersForViewer(room, meta.playerName),
    });
  }
}

function enforceVoiceMuteTransitions(
  room: ServerRoom,
  prevState: GameState | null,
  nextState: GameState
): void {
  const enteredNight =
    (!prevState || prevState.phase !== 'NIGHT') && nextState.phase === 'NIGHT';

  let changed = false;
  for (const meta of room.clients.values()) {
    if (!meta.voiceJoined) continue;
    const nextPlayer = nextState.players.find((p) => p.name === meta.playerName && p.isHuman);
    if (!nextPlayer) continue;

    const prevPlayer = prevState?.players.find((p) => p.name === meta.playerName && p.isHuman);
    const justDied = Boolean(prevPlayer?.alive && !nextPlayer.alive);

    if ((enteredNight && nextPlayer.alive) || justDied) {
      if (!meta.voiceMuted || meta.voiceSpeaking) {
        meta.voiceMuted = true;
        meta.voiceSpeaking = false;
        changed = true;
      }
    }
  }

  if (changed || enteredNight || prevState?.phase !== nextState.phase || Boolean(nextState.winner)) {
    broadcastVoicePeers(room);
  }
}

function broadcastGameState(room: ServerRoom): void {
  if (!room.gameState) return;
  for (const [ws, meta] of room.clients.entries()) {
    const player = room.gameState.players.find(
      (p) => p.name === meta.playerName && p.isHuman
    );
    if (player) {
      sendJson(ws, {
        type: 'game:state',
        state: sanitizeStateForPlayer(room.gameState, player.id),
      });
    }
  }
}

function scheduleDayTimeoutIfNeeded(room: ServerRoom): void {
  if (room.dayTimer) {
    clearTimeout(room.dayTimer);
    room.dayTimer = null;
  }
  const state = room.gameState;
  if (
    !state ||
    state.screen !== 'PLAYING' ||
    state.winner ||
    state.phase !== 'DAY' ||
    !state.dayEndsAt
  ) {
    return;
  }

  const delay = Math.max(0, state.dayEndsAt - Date.now());
  room.dayTimer = setTimeout(() => {
    room.dayTimer = null;
    const curr = room.gameState;
    if (!curr || curr.screen !== 'PLAYING' || curr.winner || curr.phase !== 'DAY') return;

    const prevState = curr;
    const nextState = forceTransitionDayToNight(curr);
    room.gameState = nextState;
    room.updatedAt = Date.now();
    if (nextState.winner) {
      room.status = 'GAME_OVER';
    }
    enforceVoiceMuteTransitions(room, prevState, nextState);
    broadcastGameState(room);
    scheduleCpuIfNeeded(room);
    scheduleDayTimeoutIfNeeded(room);
  }, delay);
}

function scheduleCpuIfNeeded(room: ServerRoom): void {
  if (room.cpuTimer) {
    clearTimeout(room.cpuTimer);
    room.cpuTimer = null;
  }
  const state = room.gameState;
  if (!state || state.screen !== 'PLAYING' || state.winner) {
    if (state?.winner) {
      room.status = 'GAME_OVER';
    }
    return;
  }

  // Only auto-advance when ALL human players are dead (spectator mode)
  const aliveHumans = state.players.filter((p) => p.isHuman && p.alive);
  if (aliveHumans.length > 0) return;

  room.cpuTimer = setTimeout(() => {
    room.cpuTimer = null;
    if (!room.gameState || room.gameState.screen !== 'PLAYING' || room.gameState.winner) return;

    const prevState = room.gameState;
    const updated = runCpuOnlySimultaneousTurn(room.gameState);
    if (updated.winner) {
      room.status = 'GAME_OVER';
    }
    room.gameState = updated;
    room.updatedAt = Date.now();
    enforceVoiceMuteTransitions(room, prevState, updated);
    broadcastGameState(room);
    scheduleCpuIfNeeded(room);
    scheduleDayTimeoutIfNeeded(room);
  }, 1100);
}

function detachSocket(ws: WebSocket, removeFromLobbyIfWaiting: boolean): void {
  for (const room of rooms.values()) {
    const meta = room.clients.get(ws);
    if (!meta) continue;
    const hadVoice = meta.voiceJoined;
    room.clients.delete(ws);

    const hasOtherSocket = Array.from(room.clients.values()).some(
      (m) => m.playerName === meta.playerName
    );
    if (hadVoice) {
      broadcastVoicePeers(room);
    }
    if (!hasOtherSocket) {
      if (room.status === 'LOBBY') {
        if (removeFromLobbyIfWaiting) {
          room.lobbyPlayers = room.lobbyPlayers.filter((p) => p.name !== meta.playerName);
          if (room.hostName === meta.playerName && room.lobbyPlayers.length > 0) {
            room.lobbyPlayers[0].isHost = true;
            room.hostName = room.lobbyPlayers[0].name;
          }
        } else {
          const lp = room.lobbyPlayers.find((p) => p.name === meta.playerName);
          if (lp) lp.connected = false;
        }
        broadcastLobby(room);
      } else if (room.gameState) {
        const gp = room.gameState.players.find(
          (p) => p.name === meta.playerName && p.isHuman
        );
        if (gp) {
          gp.connected = false;
          broadcastGameState(room);
        }
      }
    }
  }
}

setInterval(() => {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  for (const [id, room] of rooms.entries()) {
    if (room.clients.size === 0 && room.updatedAt < cutoff) {
      if (room.cpuTimer) clearTimeout(room.cpuTimer);
      if (room.dayTimer) clearTimeout(room.dayTimer);
      rooms.delete(id);
    }
  }
}, 15 * 60 * 1000);

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/healthz', (_req, res) => {
    res.status(200).json({ ok: true });
  });

  app.get('/api/rooms', (_req, res) => {
    const list: RoomSummary[] = Array.from(rooms.values())
      .sort((a, b) => Number(a.roomNumber) - Number(b.roomNumber))
      .map((room) => ({
        roomNumber: room.roomNumber,
        hostName: room.hostName,
        status: room.status,
        playerCount:
          room.status === 'LOBBY'
            ? room.lobbyPlayers.length
            : (room.gameState?.players.filter((p) => p.isHuman).length ?? room.lobbyPlayers.length),
        maxPlayers: room.maxPlayers,
        roles: room.roles,
        startPhase: room.startPhase,
      }));
    res.json({ rooms: list });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const clientIp = req.socket.remoteAddress ?? 'unknown';

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        sendJson(ws, { type: 'room:error', message: '不正なリクエスト形式です。' });
        return;
      }

      const type = msg.type;

      if (type === 'room:create') {
        const playerName = msg.playerName;
        const passcode = msg.passcode;
        const maxPlayers = Number(msg.maxPlayers);
        const roles = msg.roles as RoleConfig | undefined;
        const traitConfig = sanitizeTraitConfig(msg.traitConfig);
        const priceConfig = sanitizePriceConfig(msg.priceConfig);
        const startPhase: PhaseType = msg.startPhase === 'DAY' ? 'DAY' : 'NIGHT';
        const dayDurationSec = sanitizeDayDurationSec(msg.dayDurationSec);

        if (!isValidName(playerName)) {
          sendJson(ws, { type: 'room:error', message: 'プレイヤー名は1〜14文字で入力してください。' });
          return;
        }
        if (!isValidPasscode(passcode)) {
          sendJson(ws, { type: 'room:error', message: 'パスワードは3桁の数字で設定してください。' });
          return;
        }
        if (!Number.isInteger(maxPlayers) || maxPlayers < 4 || maxPlayers > 10) {
          sendJson(ws, { type: 'room:error', message: '参加人数は4〜10人で設定してください。' });
          return;
        }
        if (
          !roles ||
          roles.adventurer < 1 ||
          roles.werewolf < 1 ||
          roles.accomplice < 0 ||
          roles.vampire < 0 ||
          roles.adventurer + roles.werewolf + roles.accomplice + roles.vampire !== maxPlayers
        ) {
          sendJson(ws, { type: 'room:error', message: '役職数の合計が参加人数と一致していません。' });
          return;
        }

        detachSocket(ws, true);

        const cleanName = playerName.trim();
        const roomNumber = generateRoomNumber();
        const salt = crypto.randomBytes(16).toString('hex');
        const room: ServerRoom = {
          roomNumber,
          passcodeSalt: salt,
          passcodeHash: hashPasscode(passcode, salt),
          hostName: cleanName,
          maxPlayers,
          roles: { ...roles },
          traitConfig,
          priceConfig,
          startPhase,
          dayDurationSec,
          status: 'LOBBY',
          lobbyPlayers: [{ name: cleanName, connected: true, isHost: true }],
          gameState: null,
          clients: new Map([
            [
              ws,
              {
                playerName: cleanName,
                voiceJoined: false,
                voiceMuted: false,
                voiceSpeaking: false,
              },
            ],
          ]),
          cpuTimer: null,
          dayTimer: null,
          updatedAt: Date.now(),
        };
        rooms.set(roomNumber, room);
        sendJson(ws, {
          type: 'room:lobby',
          lobby: buildLobbyForPlayer(room, cleanName),
        });
        return;
      }

      if (type === 'room:join') {
        const roomNumber = normalizeRoomNumber(msg.roomNumber);
        const playerName = msg.playerName;
        const passcode = msg.passcode;

        if (!roomNumber || !rooms.has(roomNumber)) {
          sendJson(ws, { type: 'room:error', message: '指定された部屋番号が見つかりません。' });
          return;
        }
        if (!isValidName(playerName)) {
          sendJson(ws, { type: 'room:error', message: 'プレイヤー名は1〜14文字で入力してください。' });
          return;
        }
        if (!isValidPasscode(passcode)) {
          sendJson(ws, { type: 'room:error', message: '3桁の数字パスワードを入力してください。' });
          return;
        }

        const rateKey = `${clientIp}:${roomNumber}`;
        const rate = checkRateLimit(rateKey);
        if (!rate.allowed) {
          sendJson(ws, { type: 'room:error', message: rate.message });
          return;
        }

        const room = rooms.get(roomNumber)!;
        if (!verifyPasscode(room, passcode)) {
          recordFailedAuth(rateKey);
          sendJson(ws, { type: 'room:error', message: 'パスワードが一致しません。' });
          return;
        }
        clearFailedAuth(rateKey);

        const cleanName = playerName.trim();
        detachSocket(ws, true);

        if (room.status === 'LOBBY') {
          const existing = room.lobbyPlayers.find((p) => p.name === cleanName);
          if (existing) {
            existing.connected = true;
          } else {
            if (room.lobbyPlayers.length >= room.maxPlayers) {
              sendJson(ws, { type: 'room:error', message: 'この部屋はすでに満員です。' });
              return;
            }
            room.lobbyPlayers.push({
              name: cleanName,
              connected: true,
              isHost: false,
            });
          }
          room.clients.set(ws, {
            playerName: cleanName,
            voiceJoined: false,
            voiceMuted: false,
            voiceSpeaking: false,
          });
          room.updatedAt = Date.now();
          broadcastLobby(room);
          broadcastVoicePeers(room);
          return;
        }

        if (room.gameState) {
          const targetPlayer = room.gameState.players.find(
            (p) => p.name === cleanName && p.isHuman
          );
          if (!targetPlayer) {
            sendJson(ws, {
              type: 'room:error',
              message:
                'すでに対戦が始まっています。再入室する場合は参加時のプレイヤー名を入力してください。',
            });
            return;
          }
          targetPlayer.connected = true;
          room.clients.set(ws, {
            playerName: cleanName,
            voiceJoined: false,
            voiceMuted: false,
            voiceSpeaking: false,
          });
          room.updatedAt = Date.now();
          broadcastGameState(room);
          broadcastVoicePeers(room);
        }
        return;
      }

      if (type === 'room:leave') {
        detachSocket(ws, true);
        sendJson(ws, { type: 'room:left' });
        return;
      }

      let boundRoom: ServerRoom | null = null;
      let boundName = '';
      for (const room of rooms.values()) {
        const meta = room.clients.get(ws);
        if (meta) {
          boundRoom = room;
          boundName = meta.playerName;
          break;
        }
      }
      if (!boundRoom) {
        sendJson(ws, { type: 'room:error', message: '部屋に参加していません。' });
        return;
      }

      if (type === 'room:start') {
        if (boundRoom.status !== 'LOBBY') return;
        if (boundRoom.hostName !== boundName) {
          sendJson(ws, { type: 'room:error', message: 'ゲーム開始はホストのみ行えます。' });
          return;
        }

        const humanNames = boundRoom.lobbyPlayers.map((p) => p.name);
        const allNames = [...humanNames];
        let cpuIdx = 0;
        while (allNames.length < boundRoom.maxPlayers) {
          const candidate = CPU_POOL[cpuIdx % CPU_POOL.length];
          const unique = allNames.includes(candidate) ? `CPU${allNames.length + 1}` : candidate;
          allNames.push(unique);
          cpuIdx += 1;
        }

        const settings: GameSettings = {
          mode: 'online',
          playerNames: allNames,
          roles: boundRoom.roles,
          traitConfig: boundRoom.traitConfig,
          priceConfig: boundRoom.priceConfig,
          startPhase: boundRoom.startPhase,
          dayDurationSec: boundRoom.dayDurationSec,
        };
        let initial = createInitialGameState(settings, humanNames.length);
        if (initial.screen === 'PLAYING' && initial.phase === 'DAY') {
          initial = applyCpuDayChats(initial);
        }
        boundRoom.gameState = initial;
        boundRoom.status = 'PLAYING';
        boundRoom.updatedAt = Date.now();
        enforceVoiceMuteTransitions(boundRoom, null, boundRoom.gameState);
        broadcastGameState(boundRoom);
        scheduleCpuIfNeeded(boundRoom);
        scheduleDayTimeoutIfNeeded(boundRoom);
        return;
      }

      if (type === 'room:rematch') {
        if (!boundRoom.gameState || boundRoom.status !== 'GAME_OVER') return;
        const humanCount = boundRoom.gameState.players.filter((p) => p.isHuman).length;
        let initial = createInitialGameState(boundRoom.gameState.settings, humanCount);
        if (initial.screen === 'PLAYING' && initial.phase === 'DAY') {
          initial = applyCpuDayChats(initial);
        }
        boundRoom.gameState = initial;
        boundRoom.status = 'PLAYING';
        boundRoom.updatedAt = Date.now();
        enforceVoiceMuteTransitions(boundRoom, null, boundRoom.gameState);
        broadcastGameState(boundRoom);
        scheduleCpuIfNeeded(boundRoom);
        scheduleDayTimeoutIfNeeded(boundRoom);
        return;
      }

      if (type === 'voice:join') {
        const meta = boundRoom.clients.get(ws);
        if (!meta) return;
        const lockedNight = isLivingLockedInNight(boundRoom, meta.playerName);
        const gp = boundRoom.gameState?.players.find(
          (p) => p.name === meta.playerName && p.isHuman
        );
        const startMuted = lockedNight || Boolean(gp && !gp.alive);
        meta.voiceJoined = true;
        meta.voiceMuted = startMuted;
        meta.voiceSpeaking = false;
        broadcastVoicePeers(boundRoom);
        return;
      }

      if (type === 'voice:leave') {
        const meta = boundRoom.clients.get(ws);
        if (!meta) return;
        meta.voiceJoined = false;
        meta.voiceMuted = true;
        meta.voiceSpeaking = false;
        broadcastVoicePeers(boundRoom);
        return;
      }

      if (type === 'voice:state') {
        const meta = boundRoom.clients.get(ws);
        if (!meta || !meta.voiceJoined) return;
        const lockedNight = isLivingLockedInNight(boundRoom, meta.playerName);
        const requestedMuted = Boolean(msg.muted);
        const requestedSpeaking = Boolean(msg.speaking);
        meta.voiceMuted = lockedNight ? true : requestedMuted;
        meta.voiceSpeaking = meta.voiceMuted ? false : requestedSpeaking;
        broadcastVoicePeers(boundRoom);
        return;
      }

      if (type === 'voice:signal') {
        const senderMeta = boundRoom.clients.get(ws);
        if (!senderMeta || !senderMeta.voiceJoined) return;
        const targetName = typeof msg.target === 'string' ? msg.target.trim() : '';
        if (!targetName || targetName === senderMeta.playerName) return;
        const signal = msg.signal as Record<string, unknown> | undefined;
        if (
          !signal ||
          (signal.kind !== 'offer' && signal.kind !== 'answer' && signal.kind !== 'ice')
        ) {
          return;
        }
        for (const [peerWs, peerMeta] of boundRoom.clients.entries()) {
          if (peerMeta.playerName === targetName && peerMeta.voiceJoined) {
            sendJson(peerWs, {
              type: 'voice:signal',
              from: senderMeta.playerName,
              signal,
            });
          }
        }
        return;
      }

      if (type === 'game:action') {
        const state = boundRoom.gameState;
        if (!state || state.winner) return;
        const player = state.players.find((p) => p.name === boundName && p.isHuman);
        if (!player) return;

        const action = msg.action as Record<string, unknown> | undefined;
        if (!action || typeof action.kind !== 'string') return;

        let nextState: GameState | null = null;

        if (action.kind === 'goodPersonGift') {
          if (state.screen === 'GOOD_PERSON_SETUP' && state.goodPersonQueue.includes(player.id)) {
            const targetId = String(action.targetId ?? '');
            nextState = applyGoodPersonGift(state, player.id, targetId);
            if (nextState.screen === 'PLAYING' && nextState.phase === 'DAY') {
              nextState = applyCpuDayChats(nextState);
            }
          }
        } else if (action.kind === 'sendChat') {
          if (state.screen === 'PLAYING' && state.phase === 'DAY' && player.alive) {
            nextState = addChatMessage(state, player.id, String(action.text ?? ''));
          }
        } else if (state.screen === 'PLAYING') {
          if (!player.alive) {
            sendJson(ws, { type: 'room:error', message: '死亡しているため行動できません。' });
            return;
          }

          if (action.kind === 'workPick' && state.phase === 'NIGHT') {
            const cards = getShuffledWorkCards(player.role, player.trait);
            const idx = Number(action.cardIndex);
            const safeIdx = Number.isInteger(idx) && idx >= 0 && idx < 3 ? idx : 0;
            nextState = queuePlayerAction(state, player.id, {
              kind: 'workPick',
              cardIndex: safeIdx,
              amount: cards[safeIdx],
            });
          } else if (action.kind === 'buyItem' && state.phase === 'NIGHT') {
            nextState = queuePlayerAction(state, player.id, {
              kind: 'buyItem',
              itemId: String(action.itemId) as ItemId,
            });
          } else if (action.kind === 'informant' && state.phase === 'NIGHT') {
            const infType = action.infType;
            if (infType === 'investigate' || infType === 'accomplice_eye' || infType === 'grave_rob') {
              nextState = queuePlayerAction(state, player.id, {
                kind: 'informant',
                infType,
                targetId: action.targetId ? String(action.targetId) : undefined,
              });
            }
          } else if (action.kind === 'useItem') {
            nextState = queuePlayerAction(state, player.id, {
              kind: 'useItem',
              itemUid: String(action.itemUid ?? ''),
              targetId: action.targetId ? String(action.targetId) : undefined,
            });
          } else if (action.kind === 'transferItem' && state.phase === 'DAY') {
            nextState = queuePlayerAction(state, player.id, {
              kind: 'transferItem',
              itemUid: String(action.itemUid ?? ''),
              targetId: String(action.targetId ?? ''),
            });
          } else if (action.kind === 'cancelAction') {
            nextState = clearPlayerAction(state, player.id);
          } else if (action.kind === 'endSelection' || action.kind === 'nextTurn') {
            nextState = markPlayerEndSelection(state, player.id);
          }
        }

        if (nextState) {
          const prevState = boundRoom.gameState;
          boundRoom.gameState = nextState;
          boundRoom.updatedAt = Date.now();
          if (nextState.winner) {
            boundRoom.status = 'GAME_OVER';
          }
          enforceVoiceMuteTransitions(boundRoom, prevState, nextState);
          broadcastGameState(boundRoom);
          scheduleCpuIfNeeded(boundRoom);
          scheduleDayTimeoutIfNeeded(boundRoom);
        }
      }
    });

    ws.on('close', () => {
      detachSocket(ws, false);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  server.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
