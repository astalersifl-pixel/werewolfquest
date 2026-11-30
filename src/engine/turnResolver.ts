import type { GameState, QueuedAction } from '../types/game.ts';
import { applyCpuDayChats, decideCpuAction } from './aiAgent.ts';
import {
  advanceTurn,
  finalizeSimultaneousTurn,
} from './gameLogic.ts';

export function resolveSimultaneousTurn(state: GameState): GameState {
  if (state.winner || state.screen === 'GAME_OVER') return state;

  const allActions: Record<string, QueuedAction> = {};
  for (const p of state.players) {
    if (!p.alive) continue;
    if (p.isHuman) {
      allActions[p.id] = state.pendingActions[p.id] ?? { kind: 'none' };
    } else {
      allActions[p.id] = decideCpuAction(state, p);
    }
  }

  const prevPhase = state.phase;
  let next = finalizeSimultaneousTurn(state, allActions);
  if (!next.winner && next.phase === 'DAY' && prevPhase !== 'DAY') {
    next = applyCpuDayChats(next);
  }
  return next;
}

export function markPlayerEndSelection(state: GameState, playerId: string): GameState {
  if (state.screen !== 'PLAYING' || state.winner) return state;
  const player = state.players.find((p) => p.id === playerId);
  if (!player || !player.alive || !player.isHuman) return state;

  const next = structuredClone(state);
  if (!next.readyPlayerIds.includes(playerId)) {
    next.readyPlayerIds.push(playerId);
  }
  next.actionUsedThisTurn = false;
  next.lastActionSummary = null;

  const aliveHumans = next.players.filter((p) => p.alive && p.isHuman);
  const allHumansReady = aliveHumans.every((p) => next.readyPlayerIds.includes(p.id));

  if (allHumansReady) {
    return resolveSimultaneousTurn(next);
  }

  if (next.settings.mode === 'pass_and_play') {
    const nextUnreadyIdx = next.turnOrder.findIndex(
      (id) =>
        !next.readyPlayerIds.includes(id) &&
        Boolean(next.players.find((p) => p.id === id)?.alive)
    );
    if (nextUnreadyIdx !== -1) {
      next.activeTurnIndex = nextUnreadyIdx;
      next.screen = 'PASS_PRIVACY';
    }
  }

  return next;
}

export function forceTransitionDayToNight(state: GameState): GameState {
  if (state.phase !== 'DAY' || state.winner || state.screen === 'GAME_OVER') {
    return state;
  }
  const resolved = resolveSimultaneousTurn(state);
  if (resolved.phase === 'DAY' && !resolved.winner) {
    return advanceTurn(resolved);
  }
  return resolved;
}

export function runCpuOnlySimultaneousTurn(state: GameState): GameState {
  if (state.winner || state.screen === 'GAME_OVER') return state;
  return resolveSimultaneousTurn(state);
}
