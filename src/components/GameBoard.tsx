import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Coins,
  Crosshair,
  Eye,
  FastForward,
  Gift,
  HeartPulse,
  Home,
  Hourglass,
  MessageSquare,
  Moon,
  RotateCcw,
  Search,
  Send,
  Shield,
  ShoppingBag,
  Skull,
  Sparkles,
  Sun,
  Users,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import {
  GameState,
  ITEM_CATALOG,
  ItemId,
  Player,
  ROLE_LABELS,
  TRAIT_LABELS,
  getVisibleSelfTrait,
} from '../types/game';
import {
  canBuyItem,
  canUseItem,
  describeQueuedAction,
  getInformantCost,
  getItemPrice,
  getPhaseLabel,
  getShuffledWorkCards,
  isElderRestrictedNightTurn,
} from '../engine/gameLogic';
import { VoiceChatControls } from '../hooks/useVoiceChat';
import { VoiceChatBar } from './VoiceChatBar';
import { DayCountdownTimer } from './DayCountdownTimer';
import { LogModal, RolesModal, RosterModal } from './GameModals';
import { RoleArtwork, SCENE_BACKDROPS, SceneBackdrop, TraitArtwork } from './PixelArtwork';
import { sound } from '../utils/sound';

interface GameBoardProps {
  state: GameState;
  muted: boolean;
  voice: VoiceChatControls;
  onToggleMute: () => void;
  onOpenRules: () => void;
  onReturnTitle: () => void;
  onWorkPick: (playerId: string, amount: number, cardIndex: number) => void;
  onBuyItem: (playerId: string, itemId: ItemId) => void;
  onInformant: (
    playerId: string,
    action: 'investigate' | 'accomplice_eye' | 'grave_rob',
    targetId?: string
  ) => void;
  onUseItem: (playerId: string, itemUid: string, targetId?: string) => void;
  onTransferItem: (fromId: string, itemUid: string, toId: string) => void;
  onCancelAction: (playerId: string) => void;
  onEndSelection: (playerId: string) => void;
  onSendChat: (playerId: string, text: string) => void;
  onFastForwardEnd: () => void;
}

type NightTab = 'work' | 'shop' | 'informant' | 'use';
type DayTab = 'use' | 'transfer';

export const GameBoard: React.FC<GameBoardProps> = ({
  state,
  muted,
  voice,
  onToggleMute,
  onOpenRules,
  onReturnTitle,
  onWorkPick,
  onBuyItem,
  onInformant,
  onUseItem,
  onTransferItem,
  onCancelAction,
  onEndSelection,
  onSendChat,
  onFastForwardEnd,
}) => {
  const activeId = state.turnOrder[state.activeTurnIndex];
  const activePlayer = state.players.find((p) => p.id === activeId) ?? state.players[0];

  const perspectivePlayer: Player =
    state.settings.mode === 'online'
      ? (state.players.find((p) => p.id === state.viewerPlayerId) ?? state.players[0])
      : state.settings.mode === 'solo'
        ? state.players[0]
        : activePlayer;

  const isSoloSpectating = state.settings.mode === 'solo' && !state.players[0].alive;
  const isOnlineSpectating = state.settings.mode === 'online' && !perspectivePlayer.alive;

  const canControlPerspective =
    perspectivePlayer.alive &&
    perspectivePlayer.isHuman &&
    (state.settings.mode !== 'pass_and_play' || activePlayer.id === perspectivePlayer.id);

  const hasEndedSelection = state.readyPlayerIds.includes(perspectivePlayer.id);
  const queuedAction = state.pendingActions?.[perspectivePlayer.id];
  const hasQueuedAction = Boolean(queuedAction && queuedAction.kind !== 'none');
  const queuedLabel =
    hasQueuedAction && queuedAction
      ? describeQueuedAction(state, perspectivePlayer.id, queuedAction)
      : null;

  const [nightTab, setNightTab] = useState<NightTab>('work');
  const [dayTab, setDayTab] = useState<DayTab>('use');
  const [rosterOpen, setRosterOpen] = useState(false);
  const [rolesOpen, setRolesOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [lastSeenLogCount, setLastSeenLogCount] = useState<number>(state.logs.length);

  // Interactive Roster Note Dropdowns (freely editable by anyone at any time)
  const [rosterNotes, setRosterNotes] = useState<
    Record<string, { role: string; item: string }>
  >({});

  const turnKey = `${state.cycle}-${state.phase}-${state.nightTurn}-${perspectivePlayer.id}`;
  const workCards = useMemo(
    () => getShuffledWorkCards(perspectivePlayer.role, perspectivePlayer.trait),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [turnKey]
  );
  const pickedCardIdx =
    queuedAction?.kind === 'workPick' ? queuedAction.cardIndex : null;

  const isAddict = perspectivePlayer.role === 'adventurer' && perspectivePlayer.trait === 'addict';
  const isElder = perspectivePlayer.role === 'adventurer' && perspectivePlayer.trait === 'elder';
  const isElderNight2Or3 = isElderRestrictedNightTurn(
    perspectivePlayer,
    state.phase,
    state.nightTurn
  );

  const livingOthers = state.players.filter((p) => p.alive && p.id !== perspectivePlayer.id);
  const livingAll = state.players.filter((p) => p.alive);
  const deadOthers = state.players.filter((p) => !p.alive && p.id !== perspectivePlayer.id);
  const readyCount = livingAll.filter((p) => state.readyPlayerIds.includes(p.id)).length;

  const [informantMode, setInformantMode] = useState<'investigate' | 'accomplice_eye' | 'grave_rob'>(
    'investigate'
  );
  const [informantTargetId, setInformantTargetId] = useState<string>(livingOthers[0]?.id ?? '');
  const [selectedItemUid, setSelectedItemUid] = useState<string>('');
  const [itemTargetId, setItemTargetId] = useState<string>(livingOthers[0]?.id ?? '');
  const [transferTargetId, setTransferTargetId] = useState<string>(livingOthers[0]?.id ?? '');

  const [chatText, setChatText] = useState('');
  const [quickTargetId, setQuickTargetId] = useState<string>(livingOthers[0]?.id ?? '');

  useEffect(() => {
    setSelectedItemUid(perspectivePlayer.inventory[0]?.uid ?? '');
    setItemTargetId(livingOthers[0]?.id ?? '');
    setTransferTargetId(livingOthers[0]?.id ?? '');
    setInformantTargetId(
      informantMode === 'grave_rob' ? (deadOthers[0]?.id ?? '') : (livingOthers[0]?.id ?? '')
    );
    setQuickTargetId(livingOthers[0]?.id ?? '');
    if (isElder && state.phase === 'NIGHT' && state.nightTurn === 1) {
      setNightTab((prev) => (prev === 'work' ? 'informant' : prev));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnKey]);

  useEffect(() => {
    setRosterOpen(false);
    setRolesOpen(false);
    setLogOpen(false);
    if (perspectivePlayer.role !== 'accomplice' && informantMode === 'accomplice_eye') {
      setInformantMode('investigate');
    }
  }, [perspectivePlayer.id, perspectivePlayer.role, informantMode]);

  useEffect(() => {
    if (informantMode === 'grave_rob') {
      setInformantTargetId(deadOthers[0]?.id ?? '');
    } else {
      setInformantTargetId(livingOthers[0]?.id ?? '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [informantMode]);

  useEffect(() => {
    if (logOpen) {
      setLastSeenLogCount(state.logs.length);
    }
  }, [logOpen, state.logs.length]);

  const unreadLogs = logOpen ? 0 : Math.max(0, state.logs.length - lastSeenLogCount);
  const phaseLabel = getPhaseLabel(state.phase, state.nightTurn);
  const isDay = state.phase === 'DAY';

  const fellowWolves =
    perspectivePlayer.role === 'werewolf'
      ? state.players.filter(
          (p) =>
            p.id !== perspectivePlayer.id &&
            (state.settings.mode === 'online'
              ? state.knownWerewolfIds?.includes(p.id)
              : p.role === 'werewolf')
        )
      : [];

  const handleCardPick = (idx: number) => {
    if (hasEndedSelection) return;
    if (queuedAction?.kind === 'workPick' && queuedAction.cardIndex === idx) {
      sound.playClick();
      onCancelAction(perspectivePlayer.id);
      return;
    }
    sound.playCardFlip();
    onWorkPick(perspectivePlayer.id, workCards[idx], idx);
  };

  const handleBuyClick = (itemId: ItemId) => {
    if (hasEndedSelection) return;
    if (queuedAction?.kind === 'buyItem' && queuedAction.itemId === itemId) {
      sound.playClick();
      onCancelAction(perspectivePlayer.id);
      return;
    }
    if (itemId === 'super_potion') {
      sound.playHeal();
    } else {
      sound.playCoin();
    }
    onBuyItem(perspectivePlayer.id, itemId);
  };

  const handleInformantClick = () => {
    if (hasEndedSelection) return;
    if (informantMode === 'accomplice_eye' && perspectivePlayer.role !== 'accomplice') return;
    if (informantMode !== 'accomplice_eye' && !informantTargetId) return;

    const isSameSelection =
      queuedAction?.kind === 'informant' &&
      queuedAction.infType === informantMode &&
      (informantMode === 'accomplice_eye' || queuedAction.targetId === informantTargetId);

    if (isSameSelection) {
      sound.playClick();
      onCancelAction(perspectivePlayer.id);
      return;
    }

    sound.playClick();
    onInformant(
      perspectivePlayer.id,
      informantMode,
      informantMode === 'accomplice_eye' ? undefined : informantTargetId
    );
  };

  const handleUseItemClick = (uid: string, target?: string) => {
    if (hasEndedSelection) return;
    const item = perspectivePlayer.inventory.find((it) => it.uid === uid);
    if (!item) return;

    const isSameSelection =
      queuedAction?.kind === 'useItem' &&
      queuedAction.itemUid === uid &&
      (queuedAction.targetId ?? undefined) === (target ?? undefined);

    if (isSameSelection) {
      sound.playClick();
      onCancelAction(perspectivePlayer.id);
      return;
    }

    const isAttack =
      item.id === 'hand_axe' || item.id === 'light_bow' || item.id === 'holy_cross';
    if (isAttack) {
      sound.playAttack();
    } else if (item.id === 'super_potion') {
      sound.playHeal();
    } else {
      sound.playClick();
    }
    onUseItem(perspectivePlayer.id, uid, target);
  };

  const handleTransferClick = () => {
    if (hasEndedSelection || !selectedItemUid || !transferTargetId) return;
    const isSameSelection =
      queuedAction?.kind === 'transferItem' &&
      queuedAction.itemUid === selectedItemUid &&
      queuedAction.targetId === transferTargetId;

    if (isSameSelection) {
      sound.playClick();
      onCancelAction(perspectivePlayer.id);
      return;
    }

    sound.playClick();
    onTransferItem(perspectivePlayer.id, selectedItemUid, transferTargetId);
  };

  const handleCancelReservation = () => {
    if (hasEndedSelection || !hasQueuedAction) return;
    sound.playClick();
    onCancelAction(perspectivePlayer.id);
  };

  const handleEndSelectionClick = () => {
    if (hasEndedSelection) return;
    sound.playPhaseShift();
    onEndSelection(perspectivePlayer.id);
  };

  const handleSendChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    sound.playClick();
    onSendChat(perspectivePlayer.id, chatText);
    setChatText('');
  };

  const handleQuickStatement = (template: string) => {
    const targetName =
      state.players.find((p) => p.id === quickTargetId)?.name ?? livingOthers[0]?.name ?? '誰か';
    sound.playClick();
    onSendChat(perspectivePlayer.id, template.replace('{target}', targetName));
  };

  const updateRosterNote = (
    playerId: string,
    field: 'role' | 'item',
    value: string
  ) => {
    setRosterNotes((prev) => {
      const current = prev[playerId] ?? { role: '役職: ?', item: '所持品: ?' };
      return {
        ...prev,
        [playerId]: { ...current, [field]: value },
      };
    });
  };

  const visibleSelfTrait =
    perspectivePlayer.role === 'adventurer'
      ? getVisibleSelfTrait(perspectivePlayer.trait)
      : null;

  const nightBackdrop =
    nightTab === 'work'
      ? { src: SCENE_BACKDROPS.work, alt: '冒険者ギルドの依頼板とカウンター' }
      : nightTab === 'shop'
        ? { src: SCENE_BACKDROPS.shop, alt: '月夜の怪しげな夜店' }
        : nightTab === 'informant'
          ? { src: SCENE_BACKDROPS.informant, alt: '路地裏の情報屋の書斎' }
          : { src: SCENE_BACKDROPS.alley, alt: '霧に包まれた夜の石畳の路地' };

  const canSendDayChat =
    state.phase === 'DAY' &&
    perspectivePlayer.alive &&
    !isSoloSpectating &&
    !isOnlineSpectating &&
    (state.settings.mode !== 'pass_and_play' || canControlPerspective);

  return (
    <div
      className={`min-h-screen relative transition-colors duration-300 ${
        isDay ? 'bg-[#261c14]' : 'bg-[#1e1713]'
      } text-[#f5efe8]`}
    >
      {/* Ambient Fantasy Phase Backdrop */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <SceneBackdrop
          src={isDay ? SCENE_BACKDROPS.day : SCENE_BACKDROPS.alley}
          alt={isDay ? '昼のギルド評議場' : '夜の石畳の町並み'}
          opacityClass={isDay ? 'opacity-42' : 'opacity-36'}
          scrimClass={
            isDay
              ? 'bg-gradient-to-b from-[#2b2016]/45 via-[#241b13]/65 to-[#1d1510]/84'
              : 'bg-gradient-to-b from-[#231913]/48 via-[#1e1713]/68 to-[#1a130f]/86'
          }
        />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.12),transparent_65%)]" />
      </div>

      {/* Compact Top HUD */}
      <header className="border-b border-amber-200/15 bg-[#241b16]/90 backdrop-blur-xs sticky top-0 z-30">
        <div className="max-w-[1400px] mx-auto px-4 h-12 flex items-center justify-between gap-4">
          <div className="font-display text-base font-bold tracking-wide text-amber-200 whitespace-nowrap shrink-0">
            人狼Quest
          </div>

          <nav className="flex items-center gap-4 text-xs text-slate-300 overflow-x-auto">
            <span className="inline-flex items-center gap-1.5 font-medium text-white whitespace-nowrap shrink-0">
              {isDay ? (
                <Sun className="w-3.5 h-3.5 text-amber-300" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-sky-300" />
              )}
              <span className="font-mono-num">
                {state.cycle}日目 · {phaseLabel}
              </span>
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-300 whitespace-nowrap shrink-0 font-mono-num">
              選択済 <strong className="text-amber-200">{readyCount}/{livingAll.length}</strong>人
              {state.settings.mode === 'pass_and_play' && (
                <span className="text-slate-300 ml-2">· 入力中: {activePlayer.name}</span>
              )}
            </span>
            {state.globalSmokeTurns > 0 && (
              <>
                <span className="text-slate-600">·</span>
                <span className="inline-flex items-center gap-1 text-sky-300 whitespace-nowrap shrink-0">
                  <Wind className="w-3.5 h-3.5" />
                  <span>煙幕(残{state.globalSmokeTurns}T · 命中10%)</span>
                </span>
              </>
            )}
            <button
              type="button"
              onClick={onOpenRules}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-amber-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>ルール</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="inline-flex items-center gap-1 hover:text-amber-200 whitespace-nowrap shrink-0 cursor-pointer"
              aria-label={muted ? '効果音をオン' : 'ミュート'}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          </nav>

          <button
            type="button"
            onClick={onReturnTitle}
            className="px-3 py-1 text-xs font-medium bg-white/5 hover:bg-white/10 border border-white/10 rounded-md text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
            <span>{state.settings.mode === 'online' ? '退室' : '終了'}</span>
          </button>
        </div>
      </header>

      {/* Compact 2-Column Arena */}
      <main className="relative z-10 max-w-5xl mx-auto px-4 py-3 space-y-3">
        {/* Single-button toggles for Roster, Roles & Log/Meeting */}
        <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setRosterOpen(true);
            }}
            className="min-h-11 px-3 sm:px-4 py-2 bg-[#2a201a] hover:bg-[#352922] border border-white/10 hover:border-amber-400/40 rounded-xl flex items-center justify-between gap-1.5 text-xs transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5 font-semibold text-white whitespace-nowrap">
              <Users className="w-4 h-4 text-amber-300 shrink-0" />
              <span>参加者一覧</span>
            </span>
            <span className="font-mono-num text-slate-300 whitespace-nowrap">
              {livingAll.length}/{state.players.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setRolesOpen(true);
            }}
            className="min-h-11 px-3 sm:px-4 py-2 bg-[#2a201a] hover:bg-[#352922] border border-white/10 hover:border-amber-400/40 rounded-xl flex items-center justify-between gap-1.5 text-xs transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5 font-semibold text-white whitespace-nowrap">
              <Shield className="w-4 h-4 text-amber-300 shrink-0" />
              <span>役職</span>
            </span>
            <span className="font-mono-num text-slate-300 whitespace-nowrap">
              計{state.players.length}人
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setLogOpen(true);
            }}
            className={`min-h-11 px-3 sm:px-4 py-2 bg-[#2a201a] hover:bg-[#352922] border rounded-xl flex items-center justify-between gap-1.5 text-xs transition-colors cursor-pointer ${
              unreadLogs > 0
                ? 'border-amber-400/50'
                : 'border-white/10 hover:border-amber-400/40'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 font-semibold text-white whitespace-nowrap">
              <MessageSquare className="w-4 h-4 text-amber-300 shrink-0" />
              <span>ログ・会議</span>
            </span>
            <span className="font-mono-num whitespace-nowrap">
              {unreadLogs > 0 ? (
                <span className="text-amber-300 font-semibold">
                  +{unreadLogs}
                </span>
              ) : (
                <span className="text-slate-300">{state.logs.length}件</span>
              )}
            </span>
          </button>
        </div>

        {state.settings.mode === 'online' && (
          <VoiceChatBar isOnline={true} voice={voice} />
        )}

        {state.phase === 'DAY' && state.dayEndsAt && (
          <DayCountdownTimer
            dayEndsAt={state.dayEndsAt}
            totalDurationSec={state.settings.dayDurationSec ?? 90}
            serverNow={state.serverNow}
            cycle={state.cycle}
          />
        )}

        {state.globalSmokeTurns > 0 && (
          <div className="px-3.5 py-2 rounded-lg bg-sky-950/35 border border-sky-400/25 text-xs text-sky-200 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5">
              <Wind className="w-3.5 h-3.5 text-sky-300" />
              辺りが煙に包まれている（手斧・光の弓矢の命中率 10%）
            </span>
            <span className="font-mono-num text-sky-300">
              残り {state.globalSmokeTurns} ターン
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
          {/* LEFT (5 cols): Identity, Inventory & Private Intel */}
          <section className="lg:col-span-5 space-y-3">
            {/* Compact Identity & Inventory Card */}
            <div
              className={`rounded-xl p-3.5 space-y-2.5 border ${
                isAddict
                  ? 'bg-gradient-to-br from-[#38182e] via-[#2b1a23] to-[#2a201a] border-fuchsia-400/55'
                  : 'bg-[#2a201a] border-white/10'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="flex items-end gap-1.5 shrink-0">
                  <RoleArtwork
                    role={perspectivePlayer.role}
                    sizeClass="w-13 h-13"
                    className={isAddict ? 'border-fuchsia-400/70' : ''}
                  />
                  {visibleSelfTrait && (
                    <TraitArtwork trait={visibleSelfTrait} sizeClass="w-9 h-9" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-display text-base font-bold text-white truncate flex items-center gap-1.5">
                      <span>{ROLE_LABELS[perspectivePlayer.role]}</span>
                      {visibleSelfTrait && (
                        <span
                          className={`text-xs font-sans font-semibold inline-flex items-center gap-1 ${
                            isAddict ? 'text-fuchsia-300' : 'text-sky-300 font-medium'
                          }`}
                        >
                          {isAddict && <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                          <span>（{TRAIT_LABELS[visibleSelfTrait]}）</span>
                        </span>
                      )}
                    </div>
                    <div className="font-mono-num text-base font-bold text-amber-300 shrink-0">
                      {perspectivePlayer.money} ドル
                    </div>
                  </div>
                  <div className="text-xs text-slate-400 flex items-center gap-2 flex-wrap">
                    <span>{perspectivePlayer.name}</span>
                    {!perspectivePlayer.alive && (
                      <>
                        <span>·</span>
                        <span className="text-red-400 font-semibold">死亡</span>
                      </>
                    )}
                    {perspectivePlayer.wounded && perspectivePlayer.alive && (
                      <>
                        <span>·</span>
                        <span className="text-red-400 font-medium">光の矢の傷あり</span>
                      </>
                    )}
                    {fellowWolves.length > 0 && (
                      <>
                        <span>·</span>
                        <span className="text-red-400">
                          仲間: {fellowWolves.map((w) => w.name).join('・')}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {isAddict && (
                <div className="px-2.5 py-1.5 rounded-lg bg-fuchsia-950/55 border border-fuchsia-400/40 text-[11px] text-fuchsia-100 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>
                    中毒者状態：光の弓矢は購入不可 · 仕事はすべて3ドル · 3日目昼に老人へ変化
                  </span>
                </div>
              )}

              <div
                className={`pt-2 border-t flex items-center justify-between gap-2 flex-wrap text-xs ${
                  isAddict ? 'border-fuchsia-400/25' : 'border-white/10'
                }`}
              >
                <span
                  className={`inline-flex items-center gap-1 ${
                    isAddict ? 'text-fuchsia-200 font-medium' : 'text-slate-400'
                  }`}
                >
                  {isAddict && <AlertTriangle className="w-3.5 h-3.5 text-amber-300" />}
                  <span>所持品:</span>
                </span>
                {perspectivePlayer.inventory.length === 0 ? (
                  <span className={isAddict ? 'text-fuchsia-200/70' : 'text-slate-500'}>なし</span>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {perspectivePlayer.inventory.map((it) => (
                      <span
                        key={it.uid}
                        className={`px-2 py-0.5 rounded bg-[#19130f] border text-slate-200 ${
                          isAddict ? 'border-fuchsia-400/40' : 'border-white/10'
                        }`}
                      >
                        {ITEM_CATALOG[it.id].name}
                        {it.id === 'light_bow' && (
                          <span className="font-mono-num text-amber-300 ml-1">残{it.uses ?? 2}</span>
                        )}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Compact Private Intel Card */}
            <div className="bg-[#2a201a] border border-white/10 rounded-xl overflow-hidden">
              <div className="px-3.5 py-2 border-b border-white/10 flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-white">極秘メモ</h2>
                <Eye className="w-3.5 h-3.5 text-sky-300" />
              </div>
              <div className="p-2.5 space-y-1.5 max-h-36 overflow-y-auto text-xs">
                {perspectivePlayer.pendingIntel.map((pending) => (
                  <div
                    key={pending.id}
                    className="px-2.5 py-1.5 rounded bg-sky-500/10 border border-sky-400/20 text-sky-200"
                  >
                    調査中：{pending.targetName}（{pending.deliverOnCycle}日目 夜
                    {pending.deliverOnNightTurn}/3）
                  </div>
                ))}
                {perspectivePlayer.privateNotices.length === 0 &&
                perspectivePlayer.pendingIntel.length === 0 ? (
                  <p className="text-slate-500 px-1">まだ通知はありません</p>
                ) : (
                  [...perspectivePlayer.privateNotices].reverse().map((notice, i) => (
                    <div
                      key={i}
                      className="px-2.5 py-1.5 rounded bg-[#19130f] border border-white/10 text-slate-200"
                    >
                      {notice}
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>

          {/* RIGHT (7 cols): Action Console */}
          <section className="lg:col-span-7">
            {isSoloSpectating ? (
              <div className="bg-[#2a201a] border border-red-400/30 rounded-xl p-5 text-center space-y-3">
                <Skull className="w-7 h-7 text-red-400 mx-auto" />
                <div className="font-display text-base font-bold text-white">
                  観戦モード（あなたは討伐されました）
                </div>
                <button
                  type="button"
                  onClick={onFastForwardEnd}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FastForward className="w-4 h-4" />
                  <span>決着までスキップ</span>
                </button>
              </div>
            ) : isOnlineSpectating ? (
              <div className="bg-[#2a201a] border border-red-400/30 rounded-xl p-6 text-center space-y-2">
                <Skull className="w-7 h-7 text-red-400 mx-auto" />
                <div className="font-display text-base font-bold text-white">
                  観戦モード（あなたは討伐されました）
                </div>
                <p className="text-xs text-slate-300">
                  死亡者同士の霊界ボイスは常時利用可能です。他の生存者の行動完了と決着をお待ちください。
                </p>
              </div>
            ) : !canControlPerspective ? (
              <div className="bg-[#2a201a] border border-white/10 rounded-xl p-6 text-center space-y-1.5">
                <div className="text-xs text-amber-300 font-mono-num">
                  {state.cycle}日目 · {phaseLabel}
                </div>
                <div className="font-display text-base font-bold text-white">
                  {activePlayer.name} の入力準備中...
                </div>
              </div>
            ) : state.phase === 'NIGHT' ? (
              <div className="relative overflow-hidden bg-[#2a201a] border-2 border-amber-200/20 pixel-frame rounded-xl p-4">
                <SceneBackdrop
                  src={nightBackdrop.src}
                  alt={nightBackdrop.alt}
                  opacityClass="opacity-60"
                  scrimClass="bg-gradient-to-b from-[#261c15]/42 via-[#211813]/58 to-[#1b1410]/78"
                />
                <div className="relative z-10 space-y-3.5">
                  {hasEndedSelection ? (
                    <WaitingSelectionCard
                      readyCount={readyCount}
                      totalLiving={livingAll.length}
                      queuedLabel={queuedLabel}
                    />
                  ) : (
                    <>
                      {hasQueuedAction && queuedLabel && (
                        <ReservedActionBanner
                          label={queuedLabel}
                          onCancel={handleCancelReservation}
                        />
                      )}

                      {isElderNight2Or3 ? (
                        <div className="p-4 rounded-lg bg-[#19130f]/85 border border-white/10 text-center space-y-1.5">
                          <div className="text-sm font-semibold text-sky-300">特性「老人」</div>
                          <p className="text-xs text-slate-300">
                            老人は夜の2・3ターン目に行動できません（「選択終了」のみ可能です）。
                          </p>
                        </div>
                      ) : (
                        <>
                          <div className="grid grid-cols-4 gap-1 p-1 bg-[#19130f]/85 rounded-lg border border-white/10">
                            {(
                              [
                                { id: 'work', label: '仕事', matchKind: 'workPick' },
                                { id: 'shop', label: '夜店', matchKind: 'buyItem' },
                                { id: 'informant', label: '情報屋', matchKind: 'informant' },
                                { id: 'use', label: '使用', matchKind: 'useItem' },
                              ] as const
                            ).map((t) => {
                              const hasChoiceHere = queuedAction?.kind === t.matchKind;
                              return (
                                <button
                                  key={t.id}
                                  type="button"
                                  onClick={() => setNightTab(t.id)}
                                  className={`py-1.5 text-xs font-medium rounded transition-all cursor-pointer relative inline-flex items-center justify-center gap-1 ${
                                    nightTab === t.id
                                      ? hasChoiceHere
                                        ? 'bg-amber-400 text-slate-950 font-semibold shadow-[0_0_12px_rgba(245,158,11,0.5)]'
                                        : 'bg-amber-500 text-slate-950 font-semibold'
                                      : hasChoiceHere
                                        ? 'bg-amber-500/20 text-amber-200 border border-amber-400/70 shadow-[0_0_10px_rgba(245,158,11,0.35)]'
                                        : 'text-slate-300 hover:text-white'
                                  }`}
                                >
                                  <span>{t.label}</span>
                                  {hasChoiceHere && (
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full ${
                                        nightTab === t.id ? 'bg-slate-950' : 'bg-amber-300'
                                      }`}
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>

                          {nightTab === 'work' &&
                            (isElder ? (
                              <div className="p-4 rounded-lg bg-[#19130f] border border-white/10 text-center space-y-1">
                                <div className="text-xs font-semibold text-red-400">
                                  老人は夜のターンに仕事ができません
                                </div>
                                <p className="text-xs text-slate-400">
                                  夜1ターン目は情報屋を無料で利用できます。
                                </p>
                              </div>
                            ) : (
                              <div className="space-y-2.5">
                                {isAddict && (
                                  <div className="px-3 py-2 rounded-lg bg-gradient-to-r from-fuchsia-950/60 via-[#221226] to-amber-950/40 border border-fuchsia-400/50 text-xs text-fuchsia-100 flex items-center gap-2">
                                    <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                                    <span>
                                      中毒者状態：仕事のカードはすべて <strong className="font-mono-num text-amber-300">3ドル</strong> になります（3日目の昼に老人へ変化）
                                    </span>
                                  </div>
                                )}
                                <div className="grid grid-cols-3 gap-2.5">
                                  {workCards.map((_amount, idx) => {
                                    const isChosen = pickedCardIdx === idx;
                                    const locked = hasEndedSelection;
                                    return (
                                      <button
                                        key={idx}
                                        type="button"
                                        disabled={locked}
                                        onClick={() => handleCardPick(idx)}
                                        className={`py-6 rounded-lg flex flex-col items-center justify-center gap-1.5 transition-all duration-150 ${
                                          isChosen
                                            ? isAddict
                                              ? 'bg-fuchsia-500/25 border-2 border-fuchsia-300 ring-2 ring-fuchsia-400/60 shadow-[0_0_18px_rgba(232,121,249,0.45)] cursor-pointer'
                                              : 'bg-amber-500/25 border-2 border-amber-300 ring-2 ring-amber-400/60 shadow-[0_0_18px_rgba(245,158,11,0.45)] cursor-pointer'
                                            : locked
                                              ? 'bg-[#19130f] border border-white/10 opacity-45'
                                              : isAddict
                                                ? 'bg-gradient-to-b from-fuchsia-950/45 to-[#19130f] border border-fuchsia-400/55 hover:border-fuchsia-300 hover:-translate-y-0.5 cursor-pointer'
                                                : 'bg-[#19130f] border border-white/15 hover:border-amber-400/70 hover:-translate-y-0.5 cursor-pointer'
                                        }`}
                                      >
                                        {isAddict ? (
                                          <AlertTriangle className="w-5 h-5 text-fuchsia-300" />
                                        ) : isChosen ? (
                                          <CheckCircle2 className="w-5 h-5 text-amber-300" />
                                        ) : (
                                          <Sparkles className="w-5 h-5 text-amber-300/75" />
                                        )}
                                        <span
                                          className={`text-xs ${
                                            isChosen
                                              ? 'text-amber-100 font-bold'
                                              : isAddict
                                                ? 'text-fuchsia-200 font-medium'
                                                : 'text-slate-300'
                                          }`}
                                        >
                                          {isChosen
                                            ? '選択中'
                                            : isAddict
                                              ? `中毒 (3ドル) ${idx + 1}`
                                              : `カード ${idx + 1}`}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}

                          {nightTab === 'shop' && (
                            <div className="space-y-1.5">
                              {Object.values(ITEM_CATALOG).map((item) => {
                                const priceConfig = state.settings.priceConfig;
                                const price = getItemPrice(item.id, priceConfig);
                                const check = canBuyItem(perspectivePlayer, item.id, priceConfig);
                                const isBlockedByTrait =
                                  perspectivePlayer.role === 'adventurer' &&
                                  perspectivePlayer.trait === 'addict' &&
                                  item.id === 'light_bow';
                                const isChosen =
                                  queuedAction?.kind === 'buyItem' &&
                                  queuedAction.itemId === item.id;
                                return (
                                  <div
                                    key={item.id}
                                    className={`px-3 py-2 rounded-lg flex items-center justify-between gap-2 transition-all ${
                                      isChosen
                                        ? 'bg-amber-500/20 border-2 border-amber-300 ring-2 ring-amber-400/50 shadow-[0_0_16px_rgba(245,158,11,0.38)]'
                                        : 'bg-[#19130f] border border-white/10'
                                    }`}
                                  >
                                    <div className="min-w-0">
                                      <div className="text-xs font-semibold text-white">
                                        {item.name}
                                        <span className="font-mono-num text-amber-300 ml-2">
                                          {price}ドル
                                        </span>
                                        <span className="text-slate-400 font-normal ml-2">
                                          {item.summary}
                                        </span>
                                      </div>
                                      {isBlockedByTrait && (
                                        <div className="text-[11px] text-red-400 mt-0.5">
                                          {check.reason}
                                        </div>
                                      )}
                                    </div>
                                    <button
                                      type="button"
                                      disabled={!check.ok || hasEndedSelection}
                                      onClick={() => handleBuyClick(item.id)}
                                      title={check.reason}
                                      className={`px-3 py-1 text-xs font-semibold rounded shrink-0 cursor-pointer transition-all ${
                                        isChosen
                                          ? 'bg-amber-300 text-slate-950 ring-2 ring-amber-200/70 shadow-[0_0_12px_rgba(252,211,77,0.55)]'
                                          : 'bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950'
                                      }`}
                                    >
                                      {isChosen ? '選択中' : '購入'}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {nightTab === 'informant' && (
                            <div className="space-y-2.5">
                              <div className="grid grid-cols-3 gap-1.5">
                                {(
                                  [
                                    { id: 'investigate', label: '情報収集' },
                                    { id: 'accomplice_eye', label: '共犯者の目' },
                                    { id: 'grave_rob', label: '墓荒らし' },
                                  ] as const
                                ).map((opt) => {
                                  const optCost = getInformantCost(
                                    perspectivePlayer,
                                    opt.id,
                                    state.phase,
                                    state.nightTurn,
                                    state.settings.priceConfig
                                  );
                                  const isRoleRestricted =
                                    opt.id === 'accomplice_eye' &&
                                    perspectivePlayer.role !== 'accomplice';
                                  const isQueuedOpt =
                                    queuedAction?.kind === 'informant' &&
                                    queuedAction.infType === opt.id;
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      disabled={isRoleRestricted}
                                      onClick={() => {
                                        if (!isRoleRestricted) setInformantMode(opt.id);
                                      }}
                                      className={`p-2 rounded-lg text-left text-xs transition-all ${
                                        isRoleRestricted
                                          ? 'bg-[#19130f] border border-white/5 text-slate-500 opacity-50 cursor-not-allowed'
                                          : isQueuedOpt
                                            ? 'bg-sky-500/25 border-2 border-sky-300 ring-2 ring-sky-400/55 shadow-[0_0_14px_rgba(56,189,248,0.4)] text-white cursor-pointer'
                                            : informantMode === opt.id
                                              ? 'bg-sky-500/15 border border-sky-400 text-white cursor-pointer'
                                              : 'bg-[#19130f] border border-white/10 text-slate-300 cursor-pointer'
                                      }`}
                                    >
                                      <div className="font-semibold flex items-center justify-between gap-1">
                                        <span>{opt.label}</span>
                                        {isQueuedOpt && (
                                          <span className="text-[10px] text-sky-200">選択中</span>
                                        )}
                                      </div>
                                      <div
                                        className={`font-mono-num ${
                                          isRoleRestricted ? 'text-slate-500' : 'text-amber-300'
                                        }`}
                                      >
                                        {isRoleRestricted
                                          ? '共犯者専用'
                                          : optCost === 0
                                            ? '0ドル（無料）'
                                            : `${optCost}ドル`}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>

                              {informantMode === 'grave_rob' && deadOthers.length === 0 ? (
                                <div className="p-3 rounded-lg bg-[#19130f] border border-white/10 text-xs text-slate-400 text-center">
                                  まだ死亡者がいません
                                </div>
                              ) : (
                                <div className="space-y-2">
                                  {informantMode === 'accomplice_eye' ? (
                                    <div
                                      className={`p-3 rounded-lg text-xs leading-relaxed transition-all ${
                                        queuedAction?.kind === 'informant' &&
                                        queuedAction.infType === 'accomplice_eye'
                                          ? 'bg-sky-500/20 border-2 border-sky-300 ring-2 ring-sky-400/45 shadow-[0_0_14px_rgba(56,189,248,0.35)] text-sky-50'
                                          : 'bg-[#19130f] border border-white/10 text-slate-200'
                                      }`}
                                    >
                                      人狼を1人知ることができます（人狼が2人以上いる場合はランダムで1人判明します）。
                                    </div>
                                  ) : (
                                    <div className="grid grid-cols-3 gap-1.5">
                                      {(informantMode === 'grave_rob' ? deadOthers : livingOthers).map(
                                        (p) => {
                                          const isQueuedTarget =
                                            queuedAction?.kind === 'informant' &&
                                            queuedAction.infType === informantMode &&
                                            queuedAction.targetId === p.id;
                                          return (
                                            <button
                                              key={p.id}
                                              type="button"
                                              onClick={() => setInformantTargetId(p.id)}
                                              className={`px-2.5 py-1.5 rounded text-xs truncate cursor-pointer transition-all ${
                                                isQueuedTarget
                                                  ? 'bg-sky-500/25 border-2 border-sky-300 ring-2 ring-sky-400/50 shadow-[0_0_12px_rgba(56,189,248,0.4)] text-white font-semibold'
                                                  : informantTargetId === p.id
                                                    ? 'bg-sky-500/15 border border-sky-400 text-sky-200'
                                                    : 'bg-[#19130f] border border-white/10 text-slate-300'
                                              }`}
                                            >
                                              {p.name}
                                            </button>
                                          );
                                        }
                                      )}
                                    </div>
                                  )}
                                  {(() => {
                                    const cost = getInformantCost(
                                      perspectivePlayer,
                                      informantMode,
                                      state.phase,
                                      state.nightTurn,
                                      state.settings.priceConfig
                                    );
                                    const canPay =
                                      perspectivePlayer.money >= cost &&
                                      (informantMode === 'accomplice_eye'
                                        ? perspectivePlayer.role === 'accomplice'
                                        : Boolean(informantTargetId));
                                    const isChosen =
                                      queuedAction?.kind === 'informant' &&
                                      queuedAction.infType === informantMode &&
                                      (informantMode === 'accomplice_eye' ||
                                        queuedAction.targetId === informantTargetId);
                                    return (
                                      <button
                                        type="button"
                                        disabled={!canPay || hasEndedSelection}
                                        onClick={handleInformantClick}
                                        className={`w-full py-2 font-semibold text-xs rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                                          isChosen
                                            ? 'bg-sky-400 text-slate-950 ring-2 ring-sky-200/70 shadow-[0_0_16px_rgba(56,189,248,0.5)]'
                                            : 'bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950'
                                        }`}
                                      >
                                        <Search className="w-3.5 h-3.5" />
                                        <span>
                                          {isChosen
                                            ? '選択中（クリックで解除）'
                                            : cost === 0
                                              ? '無料（0ドル）で選択する'
                                              : `${cost}ドルで選択する`}
                                        </span>
                                      </button>
                                    );
                                  })()}
                                </div>
                              )}
                            </div>
                          )}

                          {nightTab === 'use' && (
                            <ItemUseSection
                              player={perspectivePlayer}
                              phase="NIGHT"
                              allLiving={livingAll}
                              livingOthers={livingOthers}
                              selectedItemUid={selectedItemUid}
                              onSelectItem={setSelectedItemUid}
                              targetId={itemTargetId}
                              onSelectTarget={setItemTargetId}
                              queuedItemUid={
                                queuedAction?.kind === 'useItem' ? queuedAction.itemUid : undefined
                              }
                              queuedTargetId={
                                queuedAction?.kind === 'useItem' ? queuedAction.targetId : undefined
                              }
                              disabled={hasEndedSelection}
                              onUse={handleUseItemClick}
                            />
                          )}
                        </>
                      )}

                      <TurnFooterBar
                        hasQueuedAction={hasQueuedAction}
                        queuedLabel={queuedLabel}
                        skipOnly={isElderNight2Or3}
                        onEndSelection={handleEndSelectionClick}
                      />
                    </>
                  )}
                </div>
              </div>
            ) : (
              /* DAY ACTION CONSOLE */
              <div className="relative overflow-hidden bg-[#2a201a] border-2 border-amber-200/20 pixel-frame rounded-xl p-4">
                <SceneBackdrop
                  src={SCENE_BACKDROPS.day}
                  alt="昼のギルド評議場"
                  opacityClass="opacity-50"
                  scrimClass="bg-gradient-to-b from-[#2b2016]/45 via-[#241b15]/62 to-[#1d1510]/80"
                />
                <div className="relative z-10 space-y-3.5">
                  <div className="space-y-2 bg-[#19130f]/85 border border-white/10 rounded-lg p-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-300 inline-flex items-center gap-1">
                        <MessageSquare className="w-3.5 h-3.5 text-amber-300" />
                        会議発言
                      </span>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={quickTargetId}
                          onChange={(e) => setQuickTargetId(e.target.value)}
                          className="text-xs bg-[#19130f] border border-white/10 rounded px-1.5 py-0.5 text-slate-200"
                          aria-label="対象"
                        >
                          {livingOthers.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleQuickStatement('{target} は『人狼』だった！')}
                          className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 text-red-300 cursor-pointer"
                        >
                          人狼報告
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickStatement('{target} は『冒険者』だった。')}
                          className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 text-sky-300 cursor-pointer"
                        >
                          冒険者報告
                        </button>
                      </div>
                    </div>

                    <form onSubmit={handleSendChatSubmit} className="flex gap-2">
                      <input
                        type="text"
                        value={chatText}
                        onChange={(e) => setChatText(e.target.value)}
                        placeholder="発言を入力..."
                        maxLength={120}
                        className="flex-1 px-2.5 py-1.5 text-xs bg-[#19130f] border border-white/10 rounded text-white focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Send className="w-3 h-3" />
                        <span>送信</span>
                      </button>
                    </form>
                  </div>

                  {hasEndedSelection ? (
                    <WaitingSelectionCard
                      readyCount={readyCount}
                      totalLiving={livingAll.length}
                      queuedLabel={queuedLabel}
                    />
                  ) : (
                    <>
                      {hasQueuedAction && queuedLabel && (
                        <ReservedActionBanner
                          label={queuedLabel}
                          onCancel={handleCancelReservation}
                        />
                      )}

                      <div className="grid grid-cols-2 gap-1 p-1 bg-[#19130f] rounded-lg border border-white/10">
                        <button
                          type="button"
                          onClick={() => setDayTab('use')}
                          className={`py-1.5 text-xs font-medium rounded cursor-pointer inline-flex items-center justify-center gap-1.5 transition-all ${
                            dayTab === 'use'
                              ? queuedAction?.kind === 'useItem'
                                ? 'bg-amber-400 text-slate-950 font-semibold shadow-[0_0_12px_rgba(245,158,11,0.5)]'
                                : 'bg-amber-500 text-slate-950 font-semibold'
                              : queuedAction?.kind === 'useItem'
                                ? 'bg-amber-500/20 text-amber-200 border border-amber-400/70 shadow-[0_0_10px_rgba(245,158,11,0.35)]'
                                : 'text-slate-300'
                          }`}
                        >
                          <span>アイテム使用</span>
                          {queuedAction?.kind === 'useItem' && (
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                dayTab === 'use' ? 'bg-slate-950' : 'bg-amber-300'
                              }`}
                            />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDayTab('transfer')}
                          className={`py-1.5 text-xs font-medium rounded cursor-pointer inline-flex items-center justify-center gap-1.5 transition-all ${
                            dayTab === 'transfer'
                              ? queuedAction?.kind === 'transferItem'
                                ? 'bg-amber-400 text-slate-950 font-semibold shadow-[0_0_12px_rgba(245,158,11,0.5)]'
                                : 'bg-amber-500 text-slate-950 font-semibold'
                              : queuedAction?.kind === 'transferItem'
                                ? 'bg-amber-500/20 text-amber-200 border border-amber-400/70 shadow-[0_0_10px_rgba(245,158,11,0.35)]'
                                : 'text-slate-300'
                          }`}
                        >
                          <span>アイテム譲渡</span>
                          {queuedAction?.kind === 'transferItem' && (
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                dayTab === 'transfer' ? 'bg-slate-950' : 'bg-amber-300'
                              }`}
                            />
                          )}
                        </button>
                      </div>

                      {dayTab === 'use' ? (
                        <ItemUseSection
                          player={perspectivePlayer}
                          phase="DAY"
                          allLiving={livingAll}
                          livingOthers={livingOthers}
                          selectedItemUid={selectedItemUid}
                          onSelectItem={setSelectedItemUid}
                          targetId={itemTargetId}
                          onSelectTarget={setItemTargetId}
                          queuedItemUid={
                            queuedAction?.kind === 'useItem' ? queuedAction.itemUid : undefined
                          }
                          queuedTargetId={
                            queuedAction?.kind === 'useItem' ? queuedAction.targetId : undefined
                          }
                          disabled={hasEndedSelection}
                          onUse={handleUseItemClick}
                        />
                      ) : (
                        <div className="space-y-2.5">
                          {isAddict && (
                            <div className="px-2.5 py-1.5 rounded-lg bg-fuchsia-950/50 border border-fuchsia-400/40 text-[11px] text-fuchsia-100 flex items-center gap-1.5">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                              <span>中毒者状態（光の弓矢は購入不可 · 3日目の昼に老人へ変化）</span>
                            </div>
                          )}
                          {perspectivePlayer.inventory.length === 0 ? (
                            <div
                              className={`p-3 rounded-lg bg-[#19130f] border text-xs text-center ${
                                isAddict ? 'border-fuchsia-400/35 text-fuchsia-200/80' : 'border-white/10 text-slate-400'
                              }`}
                            >
                              譲渡できるアイテムがありません
                            </div>
                          ) : (
                            <>
                              <div className="grid grid-cols-2 gap-1.5">
                                {perspectivePlayer.inventory.map((it) => {
                                  const isQueuedTransferItem =
                                    queuedAction?.kind === 'transferItem' &&
                                    queuedAction.itemUid === it.uid;
                                  return (
                                    <button
                                      key={it.uid}
                                      type="button"
                                      onClick={() => setSelectedItemUid(it.uid)}
                                      className={`px-2.5 py-1.5 rounded text-xs text-left cursor-pointer transition-all ${
                                        isQueuedTransferItem
                                          ? 'bg-amber-500/25 border-2 border-amber-300 ring-2 ring-amber-400/50 shadow-[0_0_12px_rgba(245,158,11,0.38)] text-amber-100 font-semibold'
                                          : selectedItemUid === it.uid
                                            ? 'bg-amber-500/15 border border-amber-400 text-amber-200'
                                            : 'bg-[#19130f] border border-white/10 text-slate-300'
                                      }`}
                                    >
                                      {ITEM_CATALOG[it.id].name}
                                    </button>
                                  );
                                })}
                              </div>
                              <div className="grid grid-cols-3 gap-1.5">
                                {livingOthers.map((p) => {
                                  const isQueuedTransferTarget =
                                    queuedAction?.kind === 'transferItem' &&
                                    queuedAction.itemUid === selectedItemUid &&
                                    queuedAction.targetId === p.id;
                                  return (
                                    <button
                                      key={p.id}
                                      type="button"
                                      onClick={() => setTransferTargetId(p.id)}
                                      className={`px-2.5 py-1.5 rounded text-xs truncate cursor-pointer transition-all ${
                                        isQueuedTransferTarget
                                          ? 'bg-amber-500/25 border-2 border-amber-300 ring-2 ring-amber-400/50 shadow-[0_0_12px_rgba(245,158,11,0.38)] text-amber-100 font-semibold'
                                          : transferTargetId === p.id
                                            ? 'bg-amber-500/15 border border-amber-400 text-amber-200'
                                            : 'bg-[#19130f] border border-white/10 text-slate-300'
                                      }`}
                                    >
                                      {p.name}
                                    </button>
                                  );
                                })}
                              </div>
                              {(() => {
                                const isChosenTransfer =
                                  queuedAction?.kind === 'transferItem' &&
                                  queuedAction.itemUid === selectedItemUid &&
                                  queuedAction.targetId === transferTargetId;
                                return (
                                  <button
                                    type="button"
                                    disabled={
                                      !selectedItemUid || !transferTargetId || hasEndedSelection
                                    }
                                    onClick={handleTransferClick}
                                    className={`w-full py-2 font-semibold text-xs rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                                      isChosenTransfer
                                        ? 'bg-amber-300 text-slate-950 ring-2 ring-amber-200/70 shadow-[0_0_16px_rgba(245,158,11,0.5)]'
                                        : 'bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950'
                                    }`}
                                  >
                                    <Gift className="w-3.5 h-3.5" />
                                    <span>
                                      {isChosenTransfer ? '選択中（クリックで解除）' : '譲渡を選択する'}
                                    </span>
                                  </button>
                                );
                              })()}
                            </>
                          )}
                        </div>
                      )}

                      <TurnFooterBar
                        hasQueuedAction={hasQueuedAction}
                        queuedLabel={queuedLabel}
                        onEndSelection={handleEndSelectionClick}
                      />
                    </>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </main>

      <RosterModal
        open={rosterOpen}
        onClose={() => setRosterOpen(false)}
        state={state}
        activePlayer={activePlayer}
        perspectivePlayer={perspectivePlayer}
        livingCount={livingAll.length}
        voicePeers={voice.peers}
        rosterNotes={rosterNotes}
        onUpdateNote={updateRosterNote}
      />

      <RolesModal
        open={rolesOpen}
        onClose={() => setRolesOpen(false)}
        state={state}
      />

      <LogModal
        open={logOpen}
        onClose={() => setLogOpen(false)}
        state={state}
        canSendDayChat={canSendDayChat}
        livingOthers={livingOthers}
        quickTargetId={quickTargetId}
        onChangeQuickTarget={setQuickTargetId}
        chatText={chatText}
        onChangeChatText={setChatText}
        onSendChatSubmit={handleSendChatSubmit}
        onQuickStatement={handleQuickStatement}
      />
    </div>
  );
};

interface ReservedActionBannerProps {
  label: string;
  onCancel: () => void;
}

const ReservedActionBanner: React.FC<ReservedActionBannerProps> = ({ label, onCancel }) => (
  <div className="px-3 py-2 rounded-lg bg-amber-500/20 border border-amber-400/70 shadow-[0_0_14px_rgba(245,158,11,0.28)] flex items-center justify-between gap-2 text-xs">
    <div className="flex items-center gap-2 min-w-0">
      <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
      <span className="text-amber-100 truncate">
        選択中：<strong className="text-white">{label}</strong>
      </span>
    </div>
    <button
      type="button"
      onClick={onCancel}
      className="px-2.5 py-1 rounded bg-[#19130f] hover:bg-red-950/60 border border-white/15 hover:border-red-400/50 text-stone-200 hover:text-red-200 inline-flex items-center gap-1 shrink-0 cursor-pointer"
    >
      <RotateCcw className="w-3 h-3" />
      <span>選択を解除</span>
    </button>
  </div>
);

interface WaitingSelectionCardProps {
  readyCount: number;
  totalLiving: number;
  queuedLabel: string | null;
}

const WaitingSelectionCard: React.FC<WaitingSelectionCardProps> = ({
  readyCount,
  totalLiving,
  queuedLabel,
}) => (
  <div className="p-5 rounded-lg bg-[#19130f]/85 border border-emerald-400/30 text-center space-y-2">
    <Hourglass className="w-6 h-6 text-emerald-300 mx-auto" />
    <div className="font-display text-base font-bold text-white">
      選択終了済み — 他のプレイヤーを待っています（
      <span className="font-mono-num text-emerald-300">
        {readyCount}/{totalLiving}人
      </span>
      ）
    </div>
    <p className="text-xs text-stone-300">
      {queuedLabel
        ? `確定した行動：${queuedLabel}`
        : '行動なし（パス）で確定しています。'}
    </p>
    <p className="text-[11px] text-slate-400">
      生存者全員が「選択終了」を押すとランダム順に行動が実行されます。
    </p>
  </div>
);

interface ItemUseSectionProps {
  player: Player;
  phase: 'DAY' | 'NIGHT';
  allLiving: Player[];
  livingOthers: Player[];
  selectedItemUid: string;
  onSelectItem: (uid: string) => void;
  targetId: string;
  onSelectTarget: (id: string) => void;
  queuedItemUid?: string;
  queuedTargetId?: string;
  disabled: boolean;
  onUse: (itemUid: string, targetId?: string) => void;
}

const ItemUseSection: React.FC<ItemUseSectionProps> = ({
  player,
  phase,
  allLiving,
  livingOthers,
  selectedItemUid,
  onSelectItem,
  targetId,
  onSelectTarget,
  queuedItemUid,
  queuedTargetId,
  disabled,
  onUse,
}) => {
  const isAddict = player.role === 'adventurer' && player.trait === 'addict';

  if (player.inventory.length === 0) {
    return (
      <div className="space-y-2">
        {isAddict && (
          <div className="px-2.5 py-1.5 rounded-lg bg-fuchsia-950/50 border border-fuchsia-400/40 text-[11px] text-fuchsia-100 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>中毒者状態：光の弓矢の購入不可（3日目の昼に老人へ変化）</span>
          </div>
        )}
        <div
          className={`p-4 rounded-lg bg-[#19130f] border text-center space-y-1 ${
            isAddict ? 'border-fuchsia-400/35' : 'border-white/10'
          }`}
        >
          <ShoppingBag className={`w-4 h-4 mx-auto ${isAddict ? 'text-fuchsia-300' : 'text-slate-500'}`} />
          <p className="text-xs text-slate-400">使用できるアイテムがありません</p>
        </div>
      </div>
    );
  }

  const activeItem =
    player.inventory.find((it) => it.uid === selectedItemUid) ?? player.inventory[0];
  const meta = ITEM_CATALOG[activeItem.id];
  const check = canUseItem(player, activeItem, phase);
  const targets = activeItem.id === 'super_potion' ? allLiving : livingOthers;
  const resolvedTargetId = targets.some((t) => t.id === targetId)
    ? targetId
    : (targets[0]?.id ?? '');
  const isCurrentChosen =
    queuedItemUid === activeItem.uid &&
    (!meta.requiresTarget || queuedTargetId === resolvedTargetId);

  return (
    <div className="space-y-2.5">
      {isAddict && (
        <div className="px-2.5 py-1.5 rounded-lg bg-fuchsia-950/50 border border-fuchsia-400/40 text-[11px] text-fuchsia-100 flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>中毒者状態：光の弓矢の購入不可（3日目の昼に老人へ変化）</span>
        </div>
      )}
      <div className="grid grid-cols-2 gap-1.5">
        {player.inventory.map((it) => {
          const itMeta = ITEM_CATALOG[it.id];
          const isQueuedItem = queuedItemUid === it.uid;
          return (
            <button
              key={it.uid}
              type="button"
              onClick={() => onSelectItem(it.uid)}
              className={`px-2.5 py-1.5 rounded text-left text-xs cursor-pointer transition-all flex items-center justify-between gap-1 ${
                isQueuedItem
                  ? 'bg-amber-500/25 border-2 border-amber-300 ring-2 ring-amber-400/55 shadow-[0_0_12px_rgba(245,158,11,0.4)] text-amber-100 font-semibold'
                  : activeItem.uid === it.uid
                    ? 'bg-amber-500/15 border border-amber-400 text-amber-200'
                    : 'bg-[#19130f] border border-white/10 text-slate-200'
              }`}
            >
              <span>
                {itMeta.name}
                {it.id === 'light_bow' && (
                  <span className="font-mono-num text-amber-300 ml-1">残{it.uses ?? 2}</span>
                )}
              </span>
              {isQueuedItem && (
                <span className="text-[10px] text-amber-200 shrink-0">選択中</span>
              )}
            </button>
          );
        })}
      </div>

      {!check.ok && <p className="text-xs text-red-400">{check.reason}</p>}

      {meta.requiresTarget && check.ok && (
        <div className="grid grid-cols-3 gap-1.5">
          {targets.map((p) => {
            const isQueuedTarget =
              queuedItemUid === activeItem.uid && queuedTargetId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectTarget(p.id)}
                className={`px-2.5 py-1.5 rounded text-xs truncate cursor-pointer transition-all ${
                  isQueuedTarget
                    ? 'bg-amber-500/25 border-2 border-amber-300 ring-2 ring-amber-400/55 shadow-[0_0_12px_rgba(245,158,11,0.4)] text-amber-100 font-semibold'
                    : resolvedTargetId === p.id
                      ? 'bg-amber-500/15 border border-amber-400 text-amber-200'
                      : 'bg-[#19130f] border border-white/10 text-slate-300'
                }`}
              >
                {p.name}
                {p.id === player.id ? '(自)' : ''}
              </button>
            );
          })}
        </div>
      )}

      <button
        type="button"
        disabled={disabled || !check.ok || (meta.requiresTarget && !resolvedTargetId)}
        onClick={() => onUse(activeItem.uid, meta.requiresTarget ? resolvedTargetId : undefined)}
        className={`w-full py-2 font-semibold text-xs rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
          isCurrentChosen
            ? 'bg-amber-300 text-slate-950 ring-2 ring-amber-200/70 shadow-[0_0_16px_rgba(245,158,11,0.5)]'
            : 'bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950'
        }`}
      >
        {activeItem.id === 'super_potion' ? (
          <HeartPulse className="w-3.5 h-3.5" />
        ) : activeItem.id === 'smoke_bomb' ? (
          <Wind className="w-3.5 h-3.5" />
        ) : (
          <Crosshair className="w-3.5 h-3.5" />
        )}
        <span>
          {isCurrentChosen
            ? `「${meta.name}」を選択中（クリックで解除）`
            : `「${meta.name}」を選択する`}
        </span>
      </button>
    </div>
  );
};

interface TurnFooterBarProps {
  hasQueuedAction: boolean;
  queuedLabel: string | null;
  skipOnly?: boolean;
  onEndSelection: () => void;
}

const TurnFooterBar: React.FC<TurnFooterBarProps> = ({
  hasQueuedAction,
  queuedLabel,
  skipOnly = false,
  onEndSelection,
}) => (
  <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
    <div className="text-xs text-slate-300 truncate">
      {hasQueuedAction ? (
        <span className="text-amber-200">選択中：{queuedLabel}（「選択終了」で確定）</span>
      ) : skipOnly ? (
        <span className="text-slate-400">このターンは行動できません</span>
      ) : (
        <span className="text-slate-400">項目を選ぶと光ります。「選択終了」で確定します</span>
      )}
    </div>
    <button
      type="button"
      onClick={onEndSelection}
      className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
        hasQueuedAction || skipOnly
          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 ring-2 ring-amber-300/60 shadow-[0_0_14px_rgba(245,158,11,0.45)]'
          : 'bg-white/10 hover:bg-white/15 text-white border border-white/15'
      }`}
    >
      選択終了
    </button>
  </div>
);
