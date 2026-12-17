import type { GameState, ItemId, Player, QueuedAction } from '../types/game.ts';
import {
  addChatMessage,
  canBuyItem,
  canUseItem,
  getInformantCost,
  getShuffledWorkCards,
  isElderRestrictedNightTurn,
} from './gameLogic.ts';

function pickRandom<T>(items: T[]): T | null {
  if (items.length === 0) return null;
  return items[Math.floor(Math.random() * items.length)];
}

function getKnownWerewolves(player: Player, allPlayers: Player[]): Set<string> {
  const known = new Set<string>();
  if (player.role === 'werewolf') {
    for (const p of allPlayers) {
      if (p.role === 'werewolf') known.add(p.id);
    }
  }
  for (const intel of player.intelHistory) {
    if (
      (intel.type === 'investigate' || intel.type === 'accomplice_eye') &&
      intel.resultText.includes('『人狼』')
    ) {
      known.add(intel.targetId);
    }
  }
  return known;
}

function getSuspectedVampires(player: Player, state: GameState): Player[] {
  const candidates: Player[] = [];
  for (const intel of player.intelHistory) {
    if (intel.type === 'investigate' && intel.resultText.includes('『人狼』')) {
      const target = state.players.find((p) => p.id === intel.targetId && p.alive);
      if (target && (player.role !== 'werewolf' || target.role !== 'werewolf')) {
        candidates.push(target);
      }
    }
  }
  return candidates;
}

export function runCpuDayChat(state: GameState, cpu: Player): GameState {
  if (!cpu.alive || state.phase !== 'DAY') return state;

  const others = state.players.filter((p) => p.alive && p.id !== cpu.id);
  if (others.length === 0) return state;

  const statements: string[] = [];

  if (cpu.wounded) {
    statements.push('昨夜、光の弓矢で傷を負った。今夜、超回復薬を買って回復しなければ。');
  }

  // Share or bluff investigation intel
  const recentIntel = cpu.intelHistory[0];
  if (recentIntel) {
    if (cpu.role === 'adventurer') {
      statements.push(`情報屋の結果を共有する。${recentIntel.resultText}`);
    } else if (cpu.role === 'werewolf' || cpu.role === 'accomplice') {
      const fakeTarget =
        pickRandom(others.filter((o) => o.role === 'adventurer')) ?? pickRandom(others);
      if (fakeTarget && Math.random() < 0.7) {
        statements.push(
          `昨夜 ${fakeTarget.name} を調べたところ、『人狼』と出た。注意した方がいい。`
        );
      }
    }
  } else {
    if (cpu.role === 'adventurer') {
      const highRollers = others.filter((o) => o.inventory.length >= 2);
      if (highRollers.length > 0 && Math.random() < 0.45) {
        const suspect = highRollers[0];
        statements.push(`${suspect.name} はアイテムの所持数が多いのが気になる。`);
      } else if (Math.random() < 0.5) {
        statements.push('まだ決定的な情報はない。夜の間に情報収集か光の弓矢の準備を進めるべきだ。');
      }
    } else if (cpu.role === 'werewolf') {
      statements.push('私はただの冒険者だ。お互い不用意な攻撃は控えよう。');
    } else if (cpu.role === 'accomplice') {
      statements.push('手分けして人狼と吸血鬼を探り出そう。誰か確かな情報を持っているか？');
    } else if (cpu.role === 'vampire') {
      statements.push('昼の会議は静観させてもらう。怪しい動きをした者から狙うべきだろう。');
    }
  }

  const chosen = pickRandom(statements);
  if (!chosen) return state;
  return addChatMessage(state, cpu.id, chosen);
}

export function applyCpuDayChats(state: GameState): GameState {
  if (state.phase !== 'DAY' || state.winner) return state;
  let curr = state;
  const aliveCpus = curr.players.filter((p) => p.alive && !p.isHuman);
  for (const cpu of aliveCpus) {
    if (Math.random() < 0.6) {
      curr = runCpuDayChat(curr, cpu);
    }
  }
  return curr;
}

export function decideCpuAction(state: GameState, cpu: Player): QueuedAction {
  if (!cpu.alive || cpu.isHuman) return { kind: 'none' };

  const others = state.players.filter((p) => p.alive && p.id !== cpu.id);
  const deadOthers = state.players.filter((p) => !p.alive && p.id !== cpu.id);
  const knownWolves = getKnownWerewolves(cpu, state.players);

  // DAY TURN: use item or transfer item
  if (state.phase === 'DAY') {
    // 1. Holy cross in Day against suspected Vampire
    const cross = cpu.inventory.find((it) => it.id === 'holy_cross');
    if (cross) {
      const vampSuspects = getSuspectedVampires(cpu, state);
      const target = pickRandom(vampSuspects) ?? (state.cycle >= 2 ? pickRandom(others) : null);
      if (target) {
        return { kind: 'useItem', itemUid: cross.uid, targetId: target.id };
      }
    }

    // 3. Accomplice transfers Hand Axe to someone likely to be Werewolf
    if (cpu.role === 'accomplice') {
      const axe = cpu.inventory.find((it) => it.id === 'hand_axe');
      if (axe && others.length > 0) {
        const target = pickRandom(others);
        if (target) {
          return { kind: 'transferItem', itemUid: axe.uid, targetId: target.id };
        }
      }
    }

    // 4. Werewolf uses Hand Axe in Day if desperate or clear target
    if (cpu.role === 'werewolf') {
      const axe = cpu.inventory.find((it) => it.id === 'hand_axe');
      if (axe) {
        const nonWolves = others.filter((o) => o.role !== 'werewolf');
        const target = pickRandom(nonWolves);
        if (target && Math.random() < 0.75) {
          return { kind: 'useItem', itemUid: axe.uid, targetId: target.id };
        }
      }
    }

    // 5. Light bow usage in Day
    const bow = cpu.inventory.find((it) => it.id === 'light_bow');
    if (bow && Math.random() < 0.55) {
      const candidates =
        cpu.role === 'werewolf'
          ? others.filter((o) => o.role !== 'werewolf')
          : others.filter((o) => knownWolves.has(o.id)).length > 0
            ? others.filter((o) => knownWolves.has(o.id))
            : others;
      const target = pickRandom(candidates);
      if (target) {
        return { kind: 'useItem', itemUid: bow.uid, targetId: target.id };
      }
    }

    return { kind: 'none' };
  }

  // NIGHT TURN: Use item, Buy item, Informant, or Work
  const priceConfig = state.settings.priceConfig;

  // 1. Buy Super Potion immediately if wounded (activates on purchase)
  if (cpu.wounded && canBuyItem(cpu, 'super_potion', priceConfig).ok) {
    return { kind: 'buyItem', itemId: 'super_potion' };
  }

  // 2. Werewolf combat priority
  if (cpu.role === 'werewolf') {
    const axe = cpu.inventory.find((it) => it.id === 'hand_axe');
    const nonWolves = others.filter((o) => o.role !== 'werewolf');
    if (axe && nonWolves.length > 0 && Math.random() < 0.85) {
      const target = pickRandom(nonWolves);
      if (target) return { kind: 'useItem', itemUid: axe.uid, targetId: target.id };
    }
    if (!axe && canBuyItem(cpu, 'hand_axe', priceConfig).ok) {
      return { kind: 'buyItem', itemId: 'hand_axe' };
    }
  }

  // 3. Accomplice buys hand axe to give to a werewolf later
  if (cpu.role === 'accomplice') {
    const hasAxe = cpu.inventory.some((it) => it.id === 'hand_axe');
    if (!hasAxe && canBuyItem(cpu, 'hand_axe', priceConfig).ok && Math.random() < 0.7) {
      return { kind: 'buyItem', itemId: 'hand_axe' };
    }
  }

  // 4. Use Light Bow if holding one & has reasonable target
  const bow = cpu.inventory.find((it) => it.id === 'light_bow');
  if (bow && canUseItem(cpu, bow, 'NIGHT').ok) {
    const priorityTargets =
      cpu.role === 'adventurer'
        ? others.filter((o) => knownWolves.has(o.id))
        : cpu.role === 'werewolf'
          ? others.filter((o) => o.role !== 'werewolf')
          : [];

    const woundedTarget = others.find(
      (o) => o.wounded && (cpu.role !== 'werewolf' || o.role !== 'werewolf')
    );

    const chosenTarget =
      pickRandom(priorityTargets) ??
      woundedTarget ??
      (state.cycle >= 2 || Math.random() < 0.45 ? pickRandom(others) : null);

    if (chosenTarget) {
      return { kind: 'useItem', itemUid: bow.uid, targetId: chosenTarget.id };
    }
  }

  // 5. Use Smoke Bomb defensively if holding one and no global smoke active
  const smoke = cpu.inventory.find((it) => it.id === 'smoke_bomb');
  if (smoke && state.globalSmokeTurns === 0 && Math.random() < 0.7) {
    return { kind: 'useItem', itemUid: smoke.uid };
  }

  // Elder restrictions in Night: Night 2 & 3 -> skip only! Night 1 -> free Informant!
  if (isElderRestrictedNightTurn(cpu, state.phase, state.nightTurn)) {
    return { kind: 'none' };
  }

  const isElder = cpu.role === 'adventurer' && cpu.trait === 'elder';
  if (isElder && state.nightTurn === 1 && others.length > 0) {
    const uninvestigated = others.filter(
      (o) => !cpu.intelHistory.some((h) => h.targetId === o.id && h.type === 'investigate')
    );
    const target = pickRandom(uninvestigated) ?? pickRandom(others);
    if (target) {
      return { kind: 'informant', infType: 'investigate', targetId: target.id };
    }
  }

  // 6. Adventurer / Vampire Informant & Shop decisions
  const investigateCost = getInformantCost(
    cpu,
    'investigate',
    state.phase,
    state.nightTurn,
    priceConfig
  );
  if (
    cpu.role === 'adventurer' &&
    cpu.money >= investigateCost &&
    others.length > 0 &&
    Math.random() < 0.65
  ) {
    const uninvestigated = others.filter(
      (o) => !cpu.intelHistory.some((h) => h.targetId === o.id && h.type === 'investigate')
    );
    const target = pickRandom(uninvestigated) ?? pickRandom(others);
    if (target) {
      return { kind: 'informant', infType: 'investigate', targetId: target.id };
    }
  }

  const graveRobCost = getInformantCost(
    cpu,
    'grave_rob',
    state.phase,
    state.nightTurn,
    priceConfig
  );
  if (
    deadOthers.length > 0 &&
    cpu.role === 'adventurer' &&
    cpu.money >= graveRobCost &&
    Math.random() < 0.35
  ) {
    const deadTarget = pickRandom(deadOthers);
    if (deadTarget) return { kind: 'informant', infType: 'grave_rob', targetId: deadTarget.id };
  }

  if (canBuyItem(cpu, 'light_bow', priceConfig).ok && Math.random() < 0.6) {
    return { kind: 'buyItem', itemId: 'light_bow' };
  }

  const accompliceEyeCost = getInformantCost(
    cpu,
    'accomplice_eye',
    state.phase,
    state.nightTurn,
    priceConfig
  );
  if (cpu.money >= accompliceEyeCost && cpu.role === 'accomplice' && Math.random() < 0.45) {
    return { kind: 'informant', infType: 'accomplice_eye' };
  }

  if (Math.random() < 0.35) {
    const preferred: ItemId =
      cpu.role === 'adventurer' && state.cycle >= 2 && Math.random() < 0.5
        ? 'holy_cross'
        : 'smoke_bomb';
    const fallback: ItemId = preferred === 'holy_cross' ? 'smoke_bomb' : 'holy_cross';
    if (canBuyItem(cpu, preferred, priceConfig).ok) {
      return { kind: 'buyItem', itemId: preferred };
    }
    if (canBuyItem(cpu, fallback, priceConfig).ok) {
      return { kind: 'buyItem', itemId: fallback };
    }
  }

  // 7. Default: Work (pick 1 of 3 shuffled cards) unless elder
  if (isElder) {
    return { kind: 'none' };
  }
  const cards = getShuffledWorkCards(cpu.role, cpu.trait);
  const cardIndex = Math.floor(Math.random() * cards.length);
  return { kind: 'workPick', cardIndex, amount: cards[cardIndex] };
}
