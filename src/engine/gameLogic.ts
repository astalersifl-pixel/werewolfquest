import {
  DEFAULT_PRICE_CONFIG,
  DEFAULT_TRAIT_CONFIG,
  ITEM_CATALOG,
  ROLE_LABELS,
  TRAIT_LABELS,
  WORK_REWARDS,
  type AdventurerTrait,
  type GameSettings,
  type GameState,
  type InformantActionType,
  type IntelRecord,
  type ItemId,
  type LogEntry,
  type PhaseType,
  type Player,
  type PriceConfig,
  type QueuedAction,
  type Role,
  type StartingTrait,
  type TraitConfig,
  type WinnerInfo,
} from '../types/game.ts';

let uidCounter = 1;
export function nextUid(prefix = 'id'): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}`;
}

export function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function rollAdventurerTrait(traitConfig?: TraitConfig): AdventurerTrait {
  const cfg = traitConfig ?? DEFAULT_TRAIT_CONFIG;
  const entries = (Object.keys(cfg) as StartingTrait[]).filter(
    (k) => cfg[k].enabled && cfg[k].weight > 0
  );
  if (entries.length === 0) {
    const anyEnabled = (Object.keys(cfg) as StartingTrait[]).find((k) => cfg[k].enabled);
    return anyEnabled ?? 'normal';
  }
  const totalWeight = entries.reduce((sum, k) => sum + cfg[k].weight, 0);
  let r = Math.random() * totalWeight;
  for (const k of entries) {
    r -= cfg[k].weight;
    if (r <= 0) return k;
  }
  return entries[entries.length - 1];
}

export function getPhaseLabel(phase: PhaseType, nightTurn: 1 | 2 | 3): string {
  return phase === 'DAY' ? '昼（会議）' : `夜 ${nightTurn}/3`;
}

export function getInvestigationRoleText(target: Player): string {
  if (target.role === 'werewolf') return '人狼';
  if (target.role === 'vampire') return '人狼';
  if (target.role === 'accomplice') return '冒険者';
  if (target.trait === 'demon_possessed') return '人狼';
  return '冒険者';
}

export function getGraveRobRoleText(target: Player): string {
  const base = ROLE_LABELS[target.role];
  if (target.role === 'adventurer' && target.trait) {
    return `${base}（${TRAIT_LABELS[target.trait]}）`;
  }
  return base;
}

export function getShuffledWorkCards(role: Role, trait?: AdventurerTrait | null): number[] {
  if (role === 'adventurer' && trait === 'addict') {
    return [3, 3, 3];
  }
  return shuffle([...WORK_REWARDS[role]]);
}

export function isElderRestrictedNightTurn(
  player: Player,
  phase: PhaseType,
  nightTurn: 1 | 2 | 3
): boolean {
  return (
    player.role === 'adventurer' &&
    player.trait === 'elder' &&
    phase === 'NIGHT' &&
    (nightTurn === 2 || nightTurn === 3)
  );
}

export function getItemPrice(itemId: ItemId, priceConfig?: PriceConfig): number {
  const configured = priceConfig?.items?.[itemId];
  if (typeof configured === 'number' && Number.isFinite(configured)) {
    return Math.max(0, Math.min(99, Math.round(configured)));
  }
  return ITEM_CATALOG[itemId].price;
}

export function getInformantCost(
  player: Player,
  action: InformantActionType,
  phase: PhaseType,
  nightTurn: 1 | 2 | 3,
  priceConfig?: PriceConfig
): number {
  if (
    player.role === 'adventurer' &&
    player.trait === 'elder' &&
    phase === 'NIGHT' &&
    nightTurn === 1
  ) {
    return 0;
  }
  const configured = priceConfig?.informant?.[action];
  if (typeof configured === 'number' && Number.isFinite(configured)) {
    return Math.max(0, Math.min(99, Math.round(configured)));
  }
  return DEFAULT_PRICE_CONFIG.informant[action];
}

export function createInitialGameState(
  settings: GameSettings,
  onlineHumanCount?: number
): GameState {
  const totalPlayers = settings.playerNames.length;
  const { adventurer, werewolf, accomplice, vampire } = settings.roles;

  const rolePool: Role[] = [
    ...Array(adventurer).fill('adventurer'),
    ...Array(werewolf).fill('werewolf'),
    ...Array(accomplice).fill('accomplice'),
    ...Array(vampire).fill('vampire'),
  ];

  while (rolePool.length < totalPlayers) rolePool.push('adventurer');
  const assignedRoles = shuffle(rolePool.slice(0, totalPlayers));

  const players: Player[] = settings.playerNames.map((name, idx) => {
    const role = assignedRoles[idx];
    const trait = role === 'adventurer' ? rollAdventurerTrait(settings.traitConfig) : null;
    const isHuman =
      settings.mode === 'pass_and_play'
        ? true
        : settings.mode === 'online'
          ? idx < (onlineHumanCount ?? totalPlayers)
          : idx === 0;
    return {
      id: `p_${idx + 1}`,
      name: name.trim() || `プレイヤー${idx + 1}`,
      isHuman,
      connected: settings.mode === 'online' ? isHuman : undefined,
      role,
      trait,
      alive: true,
      money: 0,
      inventory: [],
      wounded: false,
      goodPersonTargetId: null,
      pendingIntel: [],
      intelHistory: [],
      privateNotices: [],
    };
  });

  const goodPersonQueue: string[] = [];
  for (const p of players) {
    if (p.role === 'adventurer' && p.trait === 'good_person') {
      if (p.isHuman) {
        goodPersonQueue.push(p.id);
      } else {
        const others = players.filter((o) => o.id !== p.id);
        if (others.length > 0) {
          const target = others[Math.floor(Math.random() * others.length)];
          target.money += 1;
          p.goodPersonTargetId = target.id;
          p.privateNotices.push(`特性「お人よし」により、${target.name} に 1ドル を渡した。`);
          target.privateNotices.push(`誰か（お人よし）から 1ドル を受け取った！`);
        }
      }
    }
  }

  const startPhase = settings.startPhase;
  const turnOrder = players.filter((p) => p.isHuman && p.alive).map((p) => p.id);
  const initialReady = players.filter((p) => !p.isHuman && p.alive).map((p) => p.id);

  let screen: GameState['screen'] = 'PLAYING';
  if (goodPersonQueue.length > 0) {
    screen = settings.mode === 'pass_and_play' ? 'PASS_PRIVACY' : 'GOOD_PERSON_SETUP';
  } else if (settings.mode === 'pass_and_play') {
    screen = 'PASS_PRIVACY';
  }

  const state: GameState = {
    screen,
    settings,
    cycle: 1,
    phase: startPhase,
    nightTurn: 1,
    dayEndsAt: null,
    globalSmokeTurns: 0,
    players,
    turnOrder,
    activeTurnIndex: 0,
    pendingActions: {},
    readyPlayerIds: initialReady,
    lastResolutionTurn: 0,
    lastDeathCount: 0,
    goodPersonQueue,
    logs: [],
    winner: null,
    actionUsedThisTurn: false,
    lastActionSummary: null,
  };

  if (goodPersonQueue.length === 0) {
    applyPhaseStartEffects(state);
  }

  return state;
}

export function applyGoodPersonGift(
  state: GameState,
  giverId: string,
  targetId: string
): GameState {
  const next = structuredClone(state);
  const giver = next.players.find((p) => p.id === giverId);
  const target = next.players.find((p) => p.id === targetId);
  if (!giver || !target || giver.id === target.id) return state;

  target.money += 1;
  giver.goodPersonTargetId = target.id;
  giver.privateNotices.push(`特性「お人よし」により、${target.name} に 1ドル を渡した。`);
  target.privateNotices.push(`誰か（お人よし）から 1ドル を受け取った！`);

  next.goodPersonQueue = next.goodPersonQueue.filter((id) => id !== giverId);
  if (next.goodPersonQueue.length === 0) {
    applyPhaseStartEffects(next);
    next.screen = next.settings.mode === 'pass_and_play' ? 'PASS_PRIVACY' : 'PLAYING';
  } else {
    next.screen = next.settings.mode === 'pass_and_play' ? 'PASS_PRIVACY' : 'GOOD_PERSON_SETUP';
  }
  return next;
}

export function applyPhaseStartEffects(state: GameState): void {
  const phaseLabel = getPhaseLabel(state.phase, state.nightTurn);

  if (state.phase === 'DAY') {
    const durationSec = state.settings.dayDurationSec ?? 90;
    state.dayEndsAt = Date.now() + durationSec * 1000;
    if (state.cycle >= 3) {
      for (const p of state.players) {
        if (p.alive && p.role === 'adventurer' && p.trait === 'addict') {
          p.trait = 'elder';
          p.privateNotices.push(
            '3日目の昼を迎え、特性が「中毒者」から「老人」へと変化した！'
          );
        }
      }
    }
    state.logs.push({
      id: nextUid('log'),
      cycle: state.cycle,
      phaseLabel,
      kind: 'system',
      text: '新たな一日が始まる…',
    });
  } else {
    state.dayEndsAt = null;
    for (const p of state.players) {
      if (!p.alive) continue;
      const due = p.pendingIntel.filter(
        (intel) =>
          intel.deliverOnCycle < state.cycle ||
          (intel.deliverOnCycle === state.cycle && intel.deliverOnNightTurn <= state.nightTurn)
      );
      if (due.length > 0) {
        p.pendingIntel = p.pendingIntel.filter((intel) => !due.includes(intel));
        for (const item of due) {
          const target = state.players.find((t) => t.id === item.targetId);
          if (!target) continue;
          const resultText =
            item.type === 'investigate'
              ? `${target.name} の調査結果：『${getInvestigationRoleText(target)}』`
              : `${target.name} の墓荒らし結果：『${getGraveRobRoleText(target)}』`;

          const record: IntelRecord = {
            id: nextUid('intel'),
            cycle: state.cycle,
            phaseLabel,
            type: item.type,
            targetId: target.id,
            targetName: target.name,
            resultText,
          };
          p.intelHistory.unshift(record);
          p.privateNotices.push(resultText);
        }
      }
    }

    if (state.nightTurn === 1) {
      state.logs.push({
        id: nextUid('log'),
        cycle: state.cycle,
        phaseLabel,
        kind: 'system',
        text: '夜が訪れた…',
      });
    }
  }
}

export function evaluateVictory(players: Player[]): WinnerInfo | null {
  const deadFallen = players.find(
    (p) => !p.alive && p.role === 'adventurer' && p.trait === 'fallen_dark'
  );
  if (deadFallen) {
    return {
      faction: 'fallen_dark',
      title: '道化師（てるてる）の単独勝利',
      subtitle: `${deadFallen.name}（道化師（てるてる））が倒れた瞬間、奇妙な笑みとともに勝利をさらった！`,
      winnerIds: [deadFallen.id],
    };
  }

  const aliveWerewolves = players.filter((p) => p.alive && p.role === 'werewolf').length;
  const aliveAdventurers = players.filter((p) => p.alive && p.role === 'adventurer').length;

  if (aliveWerewolves === 0 || aliveAdventurers === 0) {
    const aliveVampires = players.filter((p) => p.alive && p.role === 'vampire');
    if (aliveVampires.length > 0) {
      return {
        faction: 'vampire',
        title: '吸血鬼の単独勝利',
        subtitle: `決着の時まで生き延びた ${aliveVampires.map((v) => v.name).join('・')} が夜の覇者となった！`,
        winnerIds: aliveVampires.map((v) => v.id),
      };
    }

    if (aliveWerewolves === 0) {
      return {
        faction: 'adventurer',
        title: '冒険者サイドの勝利',
        subtitle: 'すべての人狼が討伐され、街に平穏が戻った。',
        winnerIds: players.filter((p) => p.role === 'adventurer').map((p) => p.id),
      };
    }

    return {
      faction: 'werewolf',
      title: '人狼サイドの勝利',
      subtitle: 'すべての冒険者が倒れ、人狼と共犯者が勝利を収めた。',
      winnerIds: players
        .filter((p) => p.role === 'werewolf' || p.role === 'accomplice')
        .map((p) => p.id),
    };
  }

  return null;
}

export function canBuyItem(
  player: Player,
  itemId: ItemId,
  priceConfig?: PriceConfig
): { ok: boolean; reason?: string } {
  const price = getItemPrice(itemId, priceConfig);
  if (player.role === 'adventurer' && player.trait === 'addict' && itemId === 'light_bow') {
    return { ok: false, reason: '中毒者は光の弓矢を購入できません' };
  }
  if (player.money < price) {
    return { ok: false, reason: `所持金が不足しています（必要: ${price}ドル）` };
  }
  if (itemId === 'hand_axe' && player.role !== 'werewolf' && player.role !== 'accomplice') {
    return { ok: false, reason: '手斧は人狼と共犯者のみ購入できます' };
  }
  return { ok: true };
}

export function canUseItem(
  player: Player,
  item: { id: ItemId },
  phase: PhaseType
): { ok: boolean; reason?: string } {
  if (item.id === 'hand_axe' && player.role !== 'werewolf') {
    return { ok: false, reason: '手斧は人狼しか使用できません（共犯者は譲渡用）' };
  }
  if (item.id === 'holy_cross' && phase !== 'DAY') {
    return { ok: false, reason: '聖なる十字架は昼のターンのみ使用できます' };
  }
  return { ok: true };
}

export function performBuyItem(state: GameState, playerId: string, itemId: ItemId): GameState {
  const next = structuredClone(state);
  const player = next.players.find((p) => p.id === playerId);
  if (!player || !player.alive) return state;
  if (isElderRestrictedNightTurn(player, next.phase, next.nightTurn)) return state;

  const priceConfig = next.settings.priceConfig;
  const check = canBuyItem(player, itemId, priceConfig);
  if (!check.ok) return state;

  const meta = ITEM_CATALOG[itemId];
  const price = getItemPrice(itemId, priceConfig);
  player.money -= price;

  if (itemId === 'super_potion') {
    const wasWounded = player.wounded;
    player.wounded = false;
    const msg = wasWounded
      ? '夜店で「超回復薬」を購入・即発動し、光の弓矢の傷を癒やした！'
      : '夜店で「超回復薬」を購入・即発動した（傷はなかった）。';
    player.privateNotices.push(msg);
    next.actionUsedThisTurn = true;
    next.lastActionSummary = msg;
    return next;
  }

  player.inventory.push({
    uid: nextUid('item'),
    id: itemId,
    uses: itemId === 'light_bow' ? 2 : undefined,
  });

  player.privateNotices.push(`夜店で「${meta.name}」を ${price}ドル で購入した。`);
  next.actionUsedThisTurn = true;
  next.lastActionSummary = `夜店で「${meta.name}」を購入しました。`;
  return next;
}

export function performWork(state: GameState, playerId: string, rewardAmount: number): GameState {
  const next = structuredClone(state);
  const player = next.players.find((p) => p.id === playerId);
  if (!player || !player.alive) return state;
  if (player.role === 'adventurer' && player.trait === 'elder') return state;

  player.money += rewardAmount;
  player.privateNotices.push(`仕事で ${rewardAmount}ドル を獲得した。（所持金: ${player.money}ドル）`);
  next.actionUsedThisTurn = true;
  next.lastActionSummary = `仕事で ${rewardAmount}ドル を獲得しました。`;
  return next;
}

export function performInformant(
  state: GameState,
  playerId: string,
  action: 'investigate' | 'accomplice_eye' | 'grave_rob',
  targetId?: string,
  allowRecentlyDeadTarget = false
): GameState {
  const next = structuredClone(state);
  const player = next.players.find((p) => p.id === playerId);
  if (!player || !player.alive) return state;
  if (isElderRestrictedNightTurn(player, next.phase, next.nightTurn)) return state;

  const cost = getInformantCost(
    player,
    action,
    next.phase,
    next.nightTurn,
    next.settings.priceConfig
  );
  if (player.money < cost) return state;

  const phaseLabel = getPhaseLabel(next.phase, next.nightTurn);

  if (action === 'accomplice_eye') {
    if (player.role !== 'accomplice') return state;
    const otherAliveWolves = next.players.filter(
      (p) => p.role === 'werewolf' && p.alive && p.id !== player.id
    );
    const anyAliveWolves = next.players.filter((p) => p.role === 'werewolf' && p.alive);
    const allWolves = next.players.filter((p) => p.role === 'werewolf');
    const pool =
      otherAliveWolves.length > 0
        ? otherAliveWolves
        : anyAliveWolves.length > 0
          ? anyAliveWolves
          : allWolves;

    if (pool.length === 0) return state;

    player.money -= cost;
    const chosenWolf = pool[Math.floor(Math.random() * pool.length)];
    const resultText = `共犯者の目：${chosenWolf.name} は『人狼』だ！`;

    player.intelHistory.unshift({
      id: nextUid('intel'),
      cycle: next.cycle,
      phaseLabel,
      type: 'accomplice_eye',
      targetId: chosenWolf.id,
      targetName: chosenWolf.name,
      resultText,
    });
    player.privateNotices.push(resultText);
    next.lastActionSummary = resultText;
    next.actionUsedThisTurn = true;
    return next;
  }

  const target = next.players.find((p) => p.id === targetId);
  if (!target) return state;
  if (action === 'investigate' && !allowRecentlyDeadTarget && !target.alive) return state;
  if (action === 'grave_rob' && target.alive) return state;

  player.money -= cost;

  let deliverOnCycle = next.cycle;
  let deliverOnNightTurn = next.nightTurn + 1;
  if (next.nightTurn === 3) {
    deliverOnCycle = next.cycle + 1;
    deliverOnNightTurn = 1;
  }

  player.pendingIntel.push({
    id: nextUid('pending'),
    type: action,
    targetId: target.id,
    targetName: target.name,
    deliverOnCycle,
    deliverOnNightTurn,
  });

  const actionName = action === 'investigate' ? '情報収集' : '墓荒らし';
  const timingHint =
    next.nightTurn === 3
      ? '昼を挟むため、次の夜のターン1で判明します'
      : `次の夜ターン（${deliverOnNightTurn}/3）で判明します`;
  const msg = `${target.name} への${actionName}を依頼した（${timingHint}）。`;
  player.privateNotices.push(msg);
  next.lastActionSummary = msg;

  next.actionUsedThisTurn = true;
  return next;
}

export function performUseItem(
  state: GameState,
  playerId: string,
  itemUid: string,
  targetId?: string
): GameState {
  const next = structuredClone(state);
  const player = next.players.find((p) => p.id === playerId);
  if (!player || !player.alive) return state;
  if (isElderRestrictedNightTurn(player, next.phase, next.nightTurn)) return state;

  const itemIdx = player.inventory.findIndex((it) => it.uid === itemUid);
  if (itemIdx === -1) return state;
  const item = player.inventory[itemIdx];

  const check = canUseItem(player, item, next.phase);
  if (!check.ok) return state;

  const phaseLabel = getPhaseLabel(next.phase, next.nightTurn);

  // Smoke bomb: global 2-turn smoke screen
  if (item.id === 'smoke_bomb') {
    player.inventory.splice(itemIdx, 1);
    next.globalSmokeTurns = 2;
    player.privateNotices.push(
      '煙玉を使用した。2ターンの間、全体の手斧・光の弓矢の命中率が10%になる。'
    );
    next.logs.push({
      id: nextUid('log'),
      cycle: next.cycle,
      phaseLabel,
      kind: 'action',
      text: '誰かによって辺りが煙に包まれた…',
    });
    next.actionUsedThisTurn = true;
    next.lastActionSummary = '煙玉を使用し、辺りを煙に包みました（2ターン継続）。';
    return next;
  }

  const target = next.players.find((p) => p.id === targetId);
  if (!target || !target.alive) return state;

  if (item.id === 'super_potion') {
    player.inventory.splice(itemIdx, 1);
    const wasWounded = target.wounded;
    target.wounded = false;
    const privateMsg = wasWounded
      ? `${target.name} に「超回復薬」を使い、光の弓矢の傷を癒やした。`
      : `${target.name} に「超回復薬」を使った（傷はなかった）。`;
    player.privateNotices.push(privateMsg);
    if (target.id !== player.id && wasWounded) {
      target.privateNotices.push('誰かが「超回復薬」を使ってくれ、傷が癒えた！');
    }
    next.actionUsedThisTurn = true;
    next.lastActionSummary = privateMsg;
    return next;
  }

  if (item.id === 'holy_cross') {
    player.inventory.splice(itemIdx, 1);
    let privateMsg = '';
    if (target.role === 'vampire') {
      target.alive = false;
      target.deathReason = '聖なる十字架により討伐';
      target.deathCycle = next.cycle;
      target.deathPhaseLabel = phaseLabel;
      privateMsg = `${target.name} に「聖なる十字架」を使い、吸血鬼の討伐に成功した！`;
    } else {
      privateMsg = `${target.name} に「聖なる十字架」を使ったが、効果がなかった。`;
      target.privateNotices.push('何者かに聖なる十字架を向けられたが、何も起こらなかった。');
    }
    player.privateNotices.push(privateMsg);
    next.logs.push({
      id: nextUid('log'),
      cycle: next.cycle,
      phaseLabel,
      kind: 'combat',
      text: '誰かの悲鳴が聞こえた…',
    });
    next.actionUsedThisTurn = true;
    next.lastActionSummary = privateMsg;
    checkAndSetWinner(next);
    return next;
  }

  if (item.id === 'hand_axe') {
    player.inventory.splice(itemIdx, 1);
    const hitChance = next.globalSmokeTurns > 0 ? 0.1 : 1.0;
    const hit = Math.random() < hitChance;
    let privateMsg = '';

    if (!hit) {
      privateMsg = `${target.name} に「手斧」で襲いかかったが、煙幕により外れた！`;
      target.privateNotices.push('何者かに襲われかけたが、煙幕に守られて無事だった！');
    } else if (next.phase === 'NIGHT' && target.role === 'vampire') {
      privateMsg = `${target.name} に「手斧」で襲いかかったが、夜の闇に阻まれ倒せなかった！`;
      target.privateNotices.push('何者かに襲われたが、夜の無敵により傷ひとつ負わなかった！');
    } else {
      target.alive = false;
      target.deathReason = '手斧により討伐';
      target.deathCycle = next.cycle;
      target.deathPhaseLabel = phaseLabel;
      privateMsg = `${target.name} を「手斧」で一撃で倒した！`;
    }

    player.privateNotices.push(privateMsg);
    next.logs.push({
      id: nextUid('log'),
      cycle: next.cycle,
      phaseLabel,
      kind: 'combat',
      text: '誰かの悲鳴が聞こえた…',
    });
    next.actionUsedThisTurn = true;
    next.lastActionSummary = privateMsg;
    checkAndSetWinner(next);
    return next;
  }

  if (item.id === 'light_bow') {
    const remaining = (item.uses ?? 2) - 1;
    if (remaining <= 0) {
      player.inventory.splice(itemIdx, 1);
    } else {
      item.uses = remaining;
    }

    const hitChance = next.globalSmokeTurns > 0 ? 0.1 : 1.0;
    const hit = Math.random() < hitChance;
    let privateMsg = '';

    if (!hit) {
      privateMsg = `${target.name} に「光の弓矢」を放ったが、煙幕により外れた！`;
      target.privateNotices.push('何者かに矢を射られたが、煙幕に阻まれ外れた！');
    } else if (next.phase === 'NIGHT' && target.role === 'vampire') {
      privateMsg = `${target.name} に「光の弓矢」を放ったが、夜の無敵により無効化された！`;
      target.privateNotices.push('何者かに光の弓矢を放たれたが、夜の無敵により無効化した！');
    } else if (target.wounded) {
      target.alive = false;
      target.deathReason = '光の弓矢により討伐';
      target.deathCycle = next.cycle;
      target.deathPhaseLabel = phaseLabel;
      privateMsg = `負傷していた ${target.name} に「光の弓矢」を命中させ、倒した！`;
    } else {
      target.wounded = true;
      privateMsg = `${target.name} に「光の弓矢」を命中させ、傷を負わせた！`;
      target.privateNotices.push('何者かの「光の弓矢」を受け、傷を負った！（次の1撃で倒れる）');
    }

    player.privateNotices.push(privateMsg);
    next.logs.push({
      id: nextUid('log'),
      cycle: next.cycle,
      phaseLabel,
      kind: 'combat',
      text: '誰かの悲鳴が聞こえた…',
    });
    next.actionUsedThisTurn = true;
    next.lastActionSummary = privateMsg;
    checkAndSetWinner(next);
    return next;
  }

  return next;
}

export function performTransferItem(
  state: GameState,
  fromPlayerId: string,
  itemUid: string,
  toPlayerId: string
): GameState {
  if (state.phase !== 'DAY') return state;
  const next = structuredClone(state);
  const from = next.players.find((p) => p.id === fromPlayerId);
  const to = next.players.find((p) => p.id === toPlayerId);
  if (!from || !to || !from.alive || !to.alive || from.id === to.id) return state;

  const idx = from.inventory.findIndex((it) => it.uid === itemUid);
  if (idx === -1) return state;
  const [item] = from.inventory.splice(idx, 1);
  to.inventory.push(item);

  const itemName = ITEM_CATALOG[item.id].name;
  from.privateNotices.push(`${to.name} に「${itemName}」を譲渡した。`);
  to.privateNotices.push(`${from.name} から「${itemName}」を受け取った。`);

  next.actionUsedThisTurn = true;
  next.lastActionSummary = `${to.name} に「${itemName}」を譲渡しました。`;
  return next;
}

export function addChatMessage(
  state: GameState,
  speakerId: string,
  text: string
): GameState {
  const trimmed = text.trim();
  if (!trimmed) return state;
  const next = structuredClone(state);
  const speaker = next.players.find((p) => p.id === speakerId);
  if (!speaker || !speaker.alive) return state;

  next.logs.push({
    id: nextUid('log'),
    cycle: next.cycle,
    phaseLabel: getPhaseLabel(next.phase, next.nightTurn),
    kind: 'chat',
    speakerId: speaker.id,
    speakerName: speaker.name,
    text: trimmed,
  });
  return next;
}

export function checkAndSetWinner(state: GameState): void {
  const winner = evaluateVictory(state.players);
  if (winner) {
    state.winner = winner;
    state.dayEndsAt = null;
    state.screen = 'GAME_OVER';
    state.logs.push({
      id: nextUid('log'),
      cycle: state.cycle,
      phaseLabel: getPhaseLabel(state.phase, state.nightTurn),
      kind: 'system',
      text: `決着！ ${winner.title}`,
    });
  }
}

export function describeQueuedAction(
  state: GameState,
  _playerId: string,
  action: QueuedAction
): string {
  switch (action.kind) {
    case 'none':
      return '行動しない（パス）';
    case 'workPick':
      return `仕事（カード ${action.cardIndex + 1}）`;
    case 'buyItem': {
      const meta = ITEM_CATALOG[action.itemId];
      const price = getItemPrice(action.itemId, state.settings.priceConfig);
      return action.itemId === 'super_potion'
        ? `夜店で「${meta.name}」（${price}ドル）を購入・即発動`
        : `夜店で「${meta.name}」（${price}ドル）を購入`;
    }
    case 'informant': {
      if (action.infType === 'accomplice_eye') {
        return '情報屋「共犯者の目」（人狼を1人特定）';
      }
      const target = state.players.find((p) => p.id === action.targetId);
      const label = action.infType === 'investigate' ? '情報収集' : '墓荒らし';
      return `${target?.name ?? '対象'} への${label}`;
    }
    case 'useItem': {
      const actor = state.players.find((p) => p.id === _playerId);
      const item = actor?.inventory.find((it) => it.uid === action.itemUid);
      const itemName = item ? ITEM_CATALOG[item.id].name : 'アイテム';
      const target = action.targetId
        ? state.players.find((p) => p.id === action.targetId)
        : undefined;
      return target ? `${target.name} に「${itemName}」を使用` : `「${itemName}」を使用`;
    }
    case 'transferItem': {
      const actor = state.players.find((p) => p.id === _playerId);
      const item = actor?.inventory.find((it) => it.uid === action.itemUid);
      const itemName = item ? ITEM_CATALOG[item.id].name : 'アイテム';
      const target = state.players.find((p) => p.id === action.targetId);
      return `${target?.name ?? '対象'} に「${itemName}」を譲渡`;
    }
  }
}

export function validateQueuedAction(
  state: GameState,
  playerId: string,
  action: QueuedAction
): boolean {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || !player.alive) return false;
  if (action.kind === 'none') return true;
  if (isElderRestrictedNightTurn(player, state.phase, state.nightTurn)) return false;

  if (state.phase === 'NIGHT') {
    if (action.kind === 'workPick') {
      if (player.role === 'adventurer' && player.trait === 'elder') return false;
      return Number.isInteger(action.cardIndex) && action.cardIndex >= 0 && action.cardIndex < 3;
    }
    if (action.kind === 'buyItem') {
      return canBuyItem(player, action.itemId, state.settings.priceConfig).ok;
    }
    if (action.kind === 'informant') {
      const cost = getInformantCost(
        player,
        action.infType,
        state.phase,
        state.nightTurn,
        state.settings.priceConfig
      );
      if (player.money < cost) return false;
      if (action.infType === 'accomplice_eye') {
        return player.role === 'accomplice' && state.players.some((p) => p.role === 'werewolf');
      }
      const target = state.players.find((p) => p.id === action.targetId);
      if (!target || target.id === player.id) return false;
      if (action.infType === 'grave_rob' && target.alive) return false;
      if (action.infType === 'investigate' && !target.alive) return false;
      return true;
    }
    if (action.kind === 'useItem') {
      const item = player.inventory.find((it) => it.uid === action.itemUid);
      if (!item) return false;
      if (!canUseItem(player, item, 'NIGHT').ok) return false;
      const meta = ITEM_CATALOG[item.id];
      if (!meta.requiresTarget) return true;
      const target = state.players.find((p) => p.id === action.targetId);
      if (!target || !target.alive) return false;
      if (item.id !== 'super_potion' && target.id === player.id) return false;
      return true;
    }
    return false;
  }

  // DAY phase
  if (action.kind === 'useItem') {
    const item = player.inventory.find((it) => it.uid === action.itemUid);
    if (!item) return false;
    if (!canUseItem(player, item, 'DAY').ok) return false;
    const meta = ITEM_CATALOG[item.id];
    if (!meta.requiresTarget) return true;
    const target = state.players.find((p) => p.id === action.targetId);
    if (!target || !target.alive) return false;
    if (item.id !== 'super_potion' && target.id === player.id) return false;
    return true;
  }
  if (action.kind === 'transferItem') {
    const item = player.inventory.find((it) => it.uid === action.itemUid);
    const target = state.players.find((p) => p.id === action.targetId);
    return Boolean(item && target && target.alive && target.id !== player.id);
  }
  return false;
}

export function queuePlayerAction(
  state: GameState,
  playerId: string,
  action: QueuedAction
): GameState {
  if (state.screen !== 'PLAYING' || state.winner) return state;
  if (state.readyPlayerIds.includes(playerId)) return state;
  if (!validateQueuedAction(state, playerId, action)) return state;

  const next = structuredClone(state);
  next.pendingActions[playerId] = action;
  next.actionUsedThisTurn = action.kind !== 'none';
  next.lastActionSummary =
    action.kind === 'none' ? null : `予約中：${describeQueuedAction(next, playerId, action)}`;
  return next;
}

export function clearPlayerAction(state: GameState, playerId: string): GameState {
  if (state.screen !== 'PLAYING' || state.winner) return state;
  if (state.readyPlayerIds.includes(playerId)) return state;

  const next = structuredClone(state);
  delete next.pendingActions[playerId];
  next.actionUsedThisTurn = false;
  next.lastActionSummary = null;
  return next;
}

export function executeQueuedActionForActor(
  state: GameState,
  actorId: string,
  action: QueuedAction
): GameState {
  const actor = state.players.find((p) => p.id === actorId);
  if (!actor) return state;
  if (!actor.alive) {
    if (action.kind !== 'none') {
      const next = structuredClone(state);
      const deadActor = next.players.find((p) => p.id === actorId);
      deadActor?.privateNotices.push('行動を実行する前に討伐されてしまった…');
      return next;
    }
    return state;
  }

  switch (action.kind) {
    case 'none':
      return state;
    case 'workPick': {
      const res = performWork(state, actorId, action.amount);
      return res;
    }
    case 'buyItem': {
      const res = performBuyItem(state, actorId, action.itemId);
      if (res === state) {
        const next = structuredClone(state);
        next.players
          .find((p) => p.id === actorId)
          ?.privateNotices.push('購入条件を満たせなかったため、購入できなかった。');
        return next;
      }
      return res;
    }
    case 'informant': {
      const res = performInformant(state, actorId, action.infType, action.targetId, true);
      if (res === state) {
        const next = structuredClone(state);
        next.players
          .find((p) => p.id === actorId)
          ?.privateNotices.push('情報屋への依頼に失敗した。');
        return next;
      }
      return res;
    }
    case 'useItem': {
      const item = actor.inventory.find((it) => it.uid === action.itemUid);
      if (!item) {
        const next = structuredClone(state);
        next.players
          .find((p) => p.id === actorId)
          ?.privateNotices.push('使用するアイテムが手元になかった。');
        return next;
      }
      const meta = ITEM_CATALOG[item.id];
      if (meta.requiresTarget) {
        const target = state.players.find((p) => p.id === action.targetId);
        if (!target || !target.alive) {
          const next = structuredClone(state);
          next.players
            .find((p) => p.id === actorId)
            ?.privateNotices.push('対象がすでに倒れていたため、アイテムの使用を取りやめた。');
          return next;
        }
      }
      return performUseItem(state, actorId, action.itemUid, action.targetId);
    }
    case 'transferItem': {
      const target = state.players.find((p) => p.id === action.targetId);
      if (!target || !target.alive) {
        const next = structuredClone(state);
        next.players
          .find((p) => p.id === actorId)
          ?.privateNotices.push('相手がすでに倒れていたため、アイテムを譲渡できなかった。');
        return next;
      }
      return performTransferItem(state, actorId, action.itemUid, action.targetId);
    }
  }
}

export function advanceTurn(state: GameState): GameState {
  const next = structuredClone(state);
  if (next.winner) {
    next.screen = 'GAME_OVER';
    return next;
  }

  next.actionUsedThisTurn = false;
  next.lastActionSummary = null;
  next.pendingActions = {};

  // If finishing a NIGHT turn and neither scream nor smoke occurred during this Night turn, log 静かな夜が続く…
  if (next.phase === 'NIGHT') {
    const currLabel = getPhaseLabel(next.phase, next.nightTurn);
    const hadNightIncident = next.logs.some(
      (entry) =>
        entry.cycle === next.cycle &&
        entry.phaseLabel === currLabel &&
        (entry.text === '誰かの悲鳴が聞こえた…' ||
          entry.text === '誰かによって辺りが煙に包まれた…')
    );
    if (!hadNightIncident) {
      next.logs.push({
        id: nextUid('log'),
        cycle: next.cycle,
        phaseLabel: currLabel,
        kind: 'system',
        text: '静かな夜が続く…',
      });
    }
  }

  // Decrement global smoke if active
  if (next.globalSmokeTurns > 0) {
    next.globalSmokeTurns = Math.max(0, next.globalSmokeTurns - 1);
  }

  if (next.phase === 'NIGHT') {
    if (next.nightTurn < 3) {
      next.nightTurn = (next.nightTurn + 1) as 1 | 2 | 3;
    } else {
      next.phase = 'DAY';
      if (next.settings.startPhase === 'DAY') {
        next.cycle += 1;
      }
    }
  } else {
    next.phase = 'NIGHT';
    next.nightTurn = 1;
    if (next.settings.startPhase === 'NIGHT') {
      next.cycle += 1;
    }
  }

  const aliveHumanIds = next.players.filter((p) => p.alive && p.isHuman).map((p) => p.id);
  const aliveCpuIds = next.players.filter((p) => p.alive && !p.isHuman).map((p) => p.id);
  next.turnOrder = aliveHumanIds;
  next.activeTurnIndex = 0;
  next.readyPlayerIds = aliveCpuIds;

  applyPhaseStartEffects(next);
  checkAndSetWinner(next);

  if (!next.winner && next.settings.mode === 'pass_and_play' && aliveHumanIds.length > 0) {
    next.screen = 'PASS_PRIVACY';
  }

  return next;
}

export function finalizeSimultaneousTurn(
  state: GameState,
  allActorsActions: Record<string, QueuedAction>
): GameState {
  if (state.winner || state.screen === 'GAME_OVER') {
    return state;
  }

  const aliveBefore = new Set(state.players.filter((p) => p.alive).map((p) => p.id));
  const randomExecutionOrder = shuffle(Array.from(aliveBefore));

  let curr = structuredClone(state);
  for (const actorId of randomExecutionOrder) {
    if (curr.winner) break;
    const action = allActorsActions[actorId] ?? { kind: 'none' };
    curr = executeQueuedActionForActor(curr, actorId, action);
  }

  const aliveAfterCount = curr.players.filter((p) => p.alive).length;
  const deathCount = Math.max(0, aliveBefore.size - aliveAfterCount);
  curr.lastResolutionTurn = (state.lastResolutionTurn ?? 0) + 1;
  curr.lastDeathCount = deathCount;

  if (curr.winner) {
    curr.screen = 'GAME_OVER';
    curr.pendingActions = {};
    curr.readyPlayerIds = [];
    curr.actionUsedThisTurn = false;
    curr.lastActionSummary = null;
    return curr;
  }

  return advanceTurn(curr);
}
