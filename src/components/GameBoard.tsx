import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Coins,
  Crosshair,
  Eye,
  FastForward,
  Gift,
  HeartPulse,
  Home,
  MessageSquare,
  Moon,
  Search,
  Send,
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
  getInformantCost,
  getPhaseLabel,
  getShuffledWorkCards,
  isElderRestrictedNightTurn,
} from '../engine/gameLogic';
import { VoiceChatControls } from '../hooks/useVoiceChat';
import { VoiceChatBar } from './VoiceChatBar';
import { DayCountdownTimer } from './DayCountdownTimer';
import { LogModal, RosterModal } from './GameModals';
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
    action: 'investigate' | 'bag_check' | 'grave_rob',
    targetId: string
  ) => void;
  onUseItem: (playerId: string, itemUid: string, targetId?: string) => void;
  onTransferItem: (fromId: string, itemUid: string, toId: string) => void;
  onSendChat: (playerId: string, text: string) => void;
  onNextTurn: () => void;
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
  onSendChat,
  onNextTurn,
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

  const isHumanTurn =
    state.settings.mode === 'online'
      ? activePlayer.id === perspectivePlayer.id && activePlayer.alive
      : activePlayer.isHuman && activePlayer.alive;

  const isSoloSpectating =
    state.settings.mode === 'solo' && !state.players[0].alive;

  const [nightTab, setNightTab] = useState<NightTab>('work');
  const [dayTab, setDayTab] = useState<DayTab>('use');
  const [rosterOpen, setRosterOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [lastSeenLogCount, setLastSeenLogCount] = useState<number>(state.logs.length);

  // Interactive Roster Note Dropdowns (freely editable by anyone at any time)
  const [rosterNotes, setRosterNotes] = useState<
    Record<string, { role: string; item: string }>
  >({});

  const turnKey = `${state.cycle}-${state.phase}-${state.nightTurn}-${activePlayer.id}`;
  const workCards = useMemo(
    () => getShuffledWorkCards(activePlayer.role, activePlayer.trait),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [turnKey]
  );
  const [pickedCardIdx, setPickedCardIdx] = useState<number | null>(null);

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

  const [informantMode, setInformantMode] = useState<'investigate' | 'bag_check' | 'grave_rob'>(
    'investigate'
  );
  const [informantTargetId, setInformantTargetId] = useState<string>(livingOthers[0]?.id ?? '');
  const [selectedItemUid, setSelectedItemUid] = useState<string>('');
  const [itemTargetId, setItemTargetId] = useState<string>(livingOthers[0]?.id ?? '');
  const [transferTargetId, setTransferTargetId] = useState<string>(livingOthers[0]?.id ?? '');

  const [chatText, setChatText] = useState('');
  const [quickTargetId, setQuickTargetId] = useState<string>(livingOthers[0]?.id ?? '');

  useEffect(() => {
    setPickedCardIdx(null);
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
    setLogOpen(false);
  }, [perspectivePlayer.id]);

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
    if (pickedCardIdx !== null || state.actionUsedThisTurn) return;
    setPickedCardIdx(idx);
    sound.playCardFlip();
    onWorkPick(perspectivePlayer.id, workCards[idx], idx);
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

  const selectedItem = perspectivePlayer.inventory.find((it) => it.uid === selectedItemUid);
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
            <span className="text-slate-300 whitespace-nowrap shrink-0">
              手番: <strong className="text-amber-200">{activePlayer.name}</strong>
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
        {/* Single-button toggles for Roster & Log/Meeting */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setRosterOpen(true);
            }}
            className="min-h-11 px-4 py-2 bg-[#2a201a] hover:bg-[#352922] border border-white/10 hover:border-amber-400/40 rounded-xl flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 font-semibold text-white whitespace-nowrap">
              <Users className="w-4 h-4 text-amber-300 shrink-0" />
              <span>参加者一覧</span>
            </span>
            <span className="font-mono-num text-slate-300 whitespace-nowrap">
              生存 {livingAll.length}/{state.players.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setLogOpen(true);
            }}
            className={`min-h-11 px-4 py-2 bg-[#2a201a] hover:bg-[#352922] border rounded-xl flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
              unreadLogs > 0
                ? 'border-amber-400/50'
                : 'border-white/10 hover:border-amber-400/40'
            }`}
          >
            <span className="inline-flex items-center gap-2 font-semibold text-white whitespace-nowrap">
              <MessageSquare className="w-4 h-4 text-amber-300 shrink-0" />
              <span>ログ・会議</span>
            </span>
            <span className="font-mono-num whitespace-nowrap">
              {unreadLogs > 0 ? (
                <span className="text-amber-300 font-semibold">
                  新着 +{unreadLogs}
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
            <div className="p-2.5 space-y-1.5 max-h-32 overflow-y-auto text-xs">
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

          {/* Action Console */}
          {isSoloSpectating ? (
            <div className="bg-[#2a201a] border border-white/10 rounded-xl p-5 text-center space-y-3">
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
          ) : !isHumanTurn ? (
            <div className="bg-[#2a201a] border border-white/10 rounded-xl p-6 text-center space-y-1.5">
              <div className="text-xs text-amber-300 font-mono-num">
                {state.cycle}日目 · {phaseLabel}
              </div>
              <div className="font-display text-base font-bold text-white">
                {activePlayer.name} が行動中...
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
              {isElderNight2Or3 ? (
                <div className="p-4 rounded-lg bg-[#19130f]/85 border border-white/10 text-center space-y-1.5">
                  <div className="text-sm font-semibold text-sky-300">特性「老人」</div>
                  <p className="text-xs text-slate-300">
                    老人は夜の2・3ターン目に行動できません（スキップのみ可能です）。
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-4 gap-1 p-1 bg-[#19130f]/85 rounded-lg border border-white/10">
                    {(
                      [
                        { id: 'work', label: '仕事' },
                        { id: 'shop', label: '夜店' },
                        { id: 'informant', label: '情報屋' },
                        { id: 'use', label: '使用' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setNightTab(t.id)}
                        className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                          nightTab === t.id
                            ? 'bg-amber-500 text-slate-950 font-semibold'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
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
                          {workCards.map((amount, idx) => {
                            const revealed = pickedCardIdx !== null;
                            const isChosen = pickedCardIdx === idx;
                            const showValue = revealed && state.settings.mode !== 'online';
                            return (
                              <button
                                key={idx}
                                type="button"
                                disabled={revealed || state.actionUsedThisTurn}
                                onClick={() => handleCardPick(idx)}
                                className={`py-6 rounded-lg border flex flex-col items-center justify-center gap-1.5 transition-transform duration-150 ${
                                  revealed
                                    ? isChosen
                                      ? isAddict
                                        ? 'bg-fuchsia-500/20 border-fuchsia-400'
                                        : 'bg-amber-500/20 border-amber-400'
                                      : 'bg-[#19130f] border-white/10 opacity-50'
                                    : state.actionUsedThisTurn
                                      ? 'bg-[#19130f] border-white/10 opacity-40'
                                      : isAddict
                                        ? 'bg-gradient-to-b from-fuchsia-950/45 to-[#19130f] border-fuchsia-400/55 hover:border-fuchsia-300 hover:-translate-y-0.5 cursor-pointer'
                                        : 'bg-[#19130f] border-white/15 hover:border-amber-400/70 hover:-translate-y-0.5 cursor-pointer'
                                }`}
                              >
                                {showValue ? (
                                  <>
                                    {isAddict ? (
                                      <AlertTriangle className="w-5 h-5 text-amber-300" />
                                    ) : (
                                      <Coins className="w-5 h-5 text-amber-300" />
                                    )}
                                    <span className="font-mono-num text-lg font-bold text-white">
                                      {amount}ドル
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    {isAddict ? (
                                      <AlertTriangle className="w-5 h-5 text-fuchsia-300" />
                                    ) : (
                                      <Sparkles className="w-5 h-5 text-amber-300/75" />
                                    )}
                                    <span
                                      className={`text-xs ${
                                        isAddict ? 'text-fuchsia-200 font-medium' : 'text-slate-300'
                                      }`}
                                    >
                                      {isChosen ? '選択済' : isAddict ? `中毒 (3ドル) ${idx + 1}` : `カード ${idx + 1}`}
                                    </span>
                                  </>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}

                  {nightTab === 'shop' && (
                    <div className="space-y-1.5">
                      {Object.values(ITEM_CATALOG).map((item) => {
                        const check = canBuyItem(perspectivePlayer, item.id);
                        const isBlockedByTrait =
                          perspectivePlayer.role === 'adventurer' &&
                          perspectivePlayer.trait === 'addict' &&
                          item.id === 'light_bow';
                        return (
                          <div
                            key={item.id}
                            className="px-3 py-2 rounded-lg bg-[#19130f] border border-white/10 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white">
                                {item.name}
                                <span className="font-mono-num text-amber-300 ml-2">
                                  {item.price}ドル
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
                              disabled={!check.ok || state.actionUsedThisTurn}
                              onClick={() => {
                                sound.playCoin();
                                onBuyItem(perspectivePlayer.id, item.id);
                              }}
                              title={check.reason}
                              className="px-3 py-1 text-xs font-semibold rounded bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 shrink-0 cursor-pointer"
                            >
                              購入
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
                            { id: 'bag_check', label: '荷物調査' },
                            { id: 'grave_rob', label: '墓荒らし' },
                          ] as const
                        ).map((opt) => {
                          const optCost = getInformantCost(
                            perspectivePlayer,
                            opt.id,
                            state.phase,
                            state.nightTurn
                          );
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setInformantMode(opt.id)}
                              className={`p-2 rounded-lg border text-left text-xs cursor-pointer ${
                                informantMode === opt.id
                                  ? 'bg-sky-500/15 border-sky-400 text-white'
                                  : 'bg-[#19130f] border-white/10 text-slate-300'
                              }`}
                            >
                              <div className="font-semibold">{opt.label}</div>
                              <div className="font-mono-num text-amber-300">
                                {optCost === 0 ? '0ドル（無料）' : `${optCost}ドル`}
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
                          <div className="grid grid-cols-3 gap-1.5">
                            {(informantMode === 'grave_rob' ? deadOthers : livingOthers).map(
                              (p) => (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => setInformantTargetId(p.id)}
                                  className={`px-2.5 py-1.5 rounded border text-xs truncate cursor-pointer ${
                                    informantTargetId === p.id
                                      ? 'bg-sky-500/15 border-sky-400 text-sky-200'
                                      : 'bg-[#19130f] border-white/10 text-slate-300'
                                  }`}
                                >
                                  {p.name}
                                </button>
                              )
                            )}
                          </div>
                          {(() => {
                            const cost = getInformantCost(
                              perspectivePlayer,
                              informantMode,
                              state.phase,
                              state.nightTurn
                            );
                            const canPay =
                              perspectivePlayer.money >= cost && Boolean(informantTargetId);
                            return (
                              <button
                                type="button"
                                disabled={!canPay || state.actionUsedThisTurn}
                                onClick={() => {
                                  sound.playClick();
                                  onInformant(
                                    perspectivePlayer.id,
                                    informantMode,
                                    informantTargetId
                                  );
                                }}
                                className="w-full py-2 bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-xs rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Search className="w-3.5 h-3.5" />
                                <span>
                                  {cost === 0
                                    ? '無料（0ドル）で依頼する'
                                    : `${cost}ドルで依頼する`}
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
                      disabled={state.actionUsedThisTurn}
                      onUse={(uid, target) => {
                        if (selectedItem?.id === 'hand_axe' || selectedItem?.id === 'light_bow') {
                          sound.playAttack();
                        } else if (selectedItem?.id === 'super_potion') {
                          sound.playHeal();
                        } else {
                          sound.playClick();
                        }
                        onUseItem(perspectivePlayer.id, uid, target);
                      }}
                    />
                  )}
                </>
              )}

              <TurnFooterBar
                actionUsed={state.actionUsedThisTurn}
                summary={state.lastActionSummary}
                skipOnly={isElderNight2Or3}
                onNext={() => {
                  sound.playPhaseShift();
                  onNextTurn();
                }}
              />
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

              <div className="grid grid-cols-2 gap-1 p-1 bg-[#19130f] rounded-lg border border-white/10">
                <button
                  type="button"
                  onClick={() => setDayTab('use')}
                  className={`py-1.5 text-xs font-medium rounded cursor-pointer ${
                    dayTab === 'use'
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-300'
                  }`}
                >
                  アイテム使用
                </button>
                <button
                  type="button"
                  onClick={() => setDayTab('transfer')}
                  className={`py-1.5 text-xs font-medium rounded cursor-pointer ${
                    dayTab === 'transfer'
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-300'
                  }`}
                >
                  アイテム譲渡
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
                  disabled={state.actionUsedThisTurn}
                  onUse={(uid, target) => {
                    if (
                      selectedItem?.id === 'hand_axe' ||
                      selectedItem?.id === 'light_bow' ||
                      selectedItem?.id === 'holy_cross'
                    ) {
                      sound.playAttack();
                    } else if (selectedItem?.id === 'super_potion') {
                      sound.playHeal();
                    } else {
                      sound.playClick();
                    }
                    onUseItem(perspectivePlayer.id, uid, target);
                  }}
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
                        {perspectivePlayer.inventory.map((it) => (
                          <button
                            key={it.uid}
                            type="button"
                            onClick={() => setSelectedItemUid(it.uid)}
                            className={`px-2.5 py-1.5 rounded border text-xs text-left cursor-pointer ${
                              selectedItemUid === it.uid
                                ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                                : 'bg-[#19130f] border-white/10 text-slate-300'
                            }`}
                          >
                            {ITEM_CATALOG[it.id].name}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {livingOthers.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setTransferTargetId(p.id)}
                            className={`px-2.5 py-1.5 rounded border text-xs truncate cursor-pointer ${
                              transferTargetId === p.id
                                ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                                : 'bg-[#19130f] border-white/10 text-slate-300'
                            }`}
                          >
                            {p.name}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        disabled={
                          !selectedItemUid || !transferTargetId || state.actionUsedThisTurn
                        }
                        onClick={() => {
                          sound.playClick();
                          onTransferItem(
                            perspectivePlayer.id,
                            selectedItemUid,
                            transferTargetId
                          );
                        }}
                        className="w-full py-2 bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-xs rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Gift className="w-3.5 h-3.5" />
                        <span>譲渡する</span>
                      </button>
                    </>
                  )}
                </div>
              )}

              <TurnFooterBar
                actionUsed={state.actionUsedThisTurn}
                summary={state.lastActionSummary}
                onNext={() => {
                  sound.playPhaseShift();
                  onNextTurn();
                }}
              />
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

      <LogModal
        open={logOpen}
        onClose={() => setLogOpen(false)}
        state={state}
        canSendDayChat={
          state.phase === 'DAY' &&
          perspectivePlayer.alive &&
          !isSoloSpectating &&
          (state.settings.mode === 'online' || isHumanTurn)
        }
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

interface ItemUseSectionProps {
  player: Player;
  phase: 'DAY' | 'NIGHT';
  allLiving: Player[];
  livingOthers: Player[];
  selectedItemUid: string;
  onSelectItem: (uid: string) => void;
  targetId: string;
  onSelectTarget: (id: string) => void;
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
          return (
            <button
              key={it.uid}
              type="button"
              onClick={() => onSelectItem(it.uid)}
              className={`px-2.5 py-1.5 rounded border text-left text-xs cursor-pointer ${
                activeItem.uid === it.uid
                  ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                  : 'bg-[#19130f] border-white/10 text-slate-200'
              }`}
            >
              {itMeta.name}
              {it.id === 'light_bow' && (
                <span className="font-mono-num text-amber-300 ml-1">残{it.uses ?? 2}</span>
              )}
            </button>
          );
        })}
      </div>

      {!check.ok && <p className="text-xs text-red-400">{check.reason}</p>}

      {meta.requiresTarget && check.ok && (
        <div className="grid grid-cols-3 gap-1.5">
          {targets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectTarget(p.id)}
              className={`px-2.5 py-1.5 rounded border text-xs truncate cursor-pointer ${
                resolvedTargetId === p.id
                  ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                  : 'bg-[#19130f] border-white/10 text-slate-300'
              }`}
            >
              {p.name}
              {p.id === player.id ? '(自)' : ''}
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        disabled={disabled || !check.ok || (meta.requiresTarget && !resolvedTargetId)}
        onClick={() => onUse(activeItem.uid, meta.requiresTarget ? resolvedTargetId : undefined)}
        className="w-full py-2 bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-xs rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
      >
        {activeItem.id === 'super_potion' ? (
          <HeartPulse className="w-3.5 h-3.5" />
        ) : activeItem.id === 'smoke_bomb' ? (
          <Wind className="w-3.5 h-3.5" />
        ) : (
          <Crosshair className="w-3.5 h-3.5" />
        )}
        <span>「{meta.name}」を使う</span>
      </button>
    </div>
  );
};

interface TurnFooterBarProps {
  actionUsed: boolean;
  summary: string | null;
  skipOnly?: boolean;
  onNext: () => void;
}

const TurnFooterBar: React.FC<TurnFooterBarProps> = ({
  actionUsed,
  summary,
  skipOnly = false,
  onNext,
}) => (
  <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
    <div className="text-xs text-slate-300 truncate">
      {actionUsed ? (
        <span className="text-amber-200">{summary}</span>
      ) : skipOnly ? (
        <span className="text-slate-400">このターンは行動できません</span>
      ) : (
        <span className="text-slate-400">行動を選択するか次へ</span>
      )}
    </div>
    <button
      type="button"
      onClick={onNext}
      className={`px-4 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
        actionUsed || skipOnly
          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
          : 'bg-white/10 hover:bg-white/15 text-white border border-white/10'
      }`}
    >
      {actionUsed ? '次の手番へ' : skipOnly ? 'スキップして次へ' : 'パスして次へ'}
    </button>
  </div>
);
