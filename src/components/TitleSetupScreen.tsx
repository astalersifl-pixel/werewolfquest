import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Coins,
  DoorOpen,
  Play,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import {
  DEFAULT_PRICE_CONFIG,
  GameMode,
  GameSettings,
  INFORMANT_LABELS,
  ITEM_CATALOG,
  InformantActionType,
  ItemId,
  PhaseType,
  PriceConfig,
  ROLE_LABELS,
  RoleConfig,
  RoomSummary,
  StartingTrait,
  TRAIT_LABELS,
  TraitConfig,
} from '../types/game';
import { PIXEL_TITLE_BG_URL, RoleArtwork, TraitArtwork } from './PixelArtwork';

interface TitleSetupScreenProps {
  initialSettings: GameSettings;
  roomError: string | null;
  lastRoomHint: { roomNumber: string; playerName: string } | null;
  onStartLocalGame: (settings: GameSettings) => void;
  onCreateOnlineRoom: (params: {
    playerName: string;
    passcode: string;
    maxPlayers: number;
    roles: RoleConfig;
    traitConfig: TraitConfig;
    priceConfig: PriceConfig;
    startPhase: PhaseType;
    dayDurationSec: number;
  }) => void;
  onJoinOnlineRoom: (params: {
    roomNumber: string;
    playerName: string;
    passcode: string;
  }) => void;
  onPriceConfigChange?: (priceConfig: PriceConfig) => void;
  onOpenRules: () => void;
}

const DEFAULT_NAMES = [
  'あなた',
  'アレン',
  'セリア',
  'ガルド',
  'リリス',
  'バルド',
  'ノア',
  'エレナ',
  'ダイン',
  'ミア',
];

const TRAIT_KEYS: StartingTrait[] = [
  'normal',
  'demon_possessed',
  'good_person',
  'fallen_dark',
  'addict',
];

export const TitleSetupScreen: React.FC<TitleSetupScreenProps> = ({
  initialSettings,
  roomError,
  lastRoomHint,
  onStartLocalGame,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onPriceConfigChange,
  onOpenRules,
}) => {
  const [mode, setMode] = useState<GameMode>(initialSettings.mode);
  const [onlineTab, setOnlineTab] = useState<'create' | 'join'>(
    lastRoomHint ? 'join' : 'create'
  );

  const [playerCount, setPlayerCount] = useState<number>(initialSettings.playerNames.length);
  const [names, setNames] = useState<string[]>(() => {
    const arr = [...DEFAULT_NAMES];
    initialSettings.playerNames.forEach((n, i) => {
      if (i < arr.length) arr[i] = n;
    });
    return arr;
  });
  const [roles, setRoles] = useState<RoleConfig>(initialSettings.roles);
  const [traitConfig, setTraitConfig] = useState<TraitConfig>(initialSettings.traitConfig);
  const [priceConfig, setPriceConfig] = useState<PriceConfig>(() =>
    structuredClone(initialSettings.priceConfig ?? DEFAULT_PRICE_CONFIG)
  );
  const [showTraitEditor, setShowTraitEditor] = useState(false);
  const [showPriceEditor, setShowPriceEditor] = useState(false);
  const [startPhase, setStartPhase] = useState<PhaseType>(initialSettings.startPhase);
  const [dayDurationSec, setDayDurationSec] = useState<number>(
    initialSettings.dayDurationSec ?? 90
  );

  const [myOnlineName, setMyOnlineName] = useState(lastRoomHint?.playerName || 'あなた');
  const [createPasscode, setCreatePasscode] = useState('123');
  const [joinRoomNumber, setJoinRoomNumber] = useState(lastRoomHint?.roomNumber || '');
  const [joinPasscode, setJoinPasscode] = useState('');
  const [activeRooms, setActiveRooms] = useState<RoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);

  const [bgError, setBgError] = useState(false);

  const fetchRooms = async () => {
    setLoadingRooms(true);
    try {
      const res = await fetch('/api/rooms');
      if (res.ok) {
        const data = (await res.json()) as { rooms: RoomSummary[] };
        setActiveRooms(data.rooms ?? []);
      }
    } catch {
      // Ignore network error
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    if (mode === 'online') {
      fetchRooms();
    }
  }, [mode, onlineTab]);

  const totalRoles = roles.adventurer + roles.werewolf + roles.accomplice + roles.vampire;
  const isValidRoles =
    totalRoles === playerCount && roles.adventurer >= 1 && roles.werewolf >= 1;
  const enabledTraitTotal = TRAIT_KEYS.reduce(
    (sum, k) => sum + (traitConfig[k].enabled ? traitConfig[k].weight : 0),
    0
  );
  const isValidTraits = enabledTraitTotal > 0;
  const isCreatePasscodeValid = /^\d{3}$/.test(createPasscode);
  const isJoinPasscodeValid = /^\d{3}$/.test(joinPasscode);

  const handlePlayerCountChange = (nextCount: number) => {
    const clamped = Math.max(4, Math.min(10, nextCount));
    setPlayerCount(clamped);
    const diff = clamped - totalRoles;
    setRoles((prev) => ({
      ...prev,
      adventurer: Math.max(1, prev.adventurer + diff),
    }));
  };

  const adjustRole = (key: keyof RoleConfig, delta: number) => {
    setRoles((prev) => {
      const minVal = key === 'adventurer' || key === 'werewolf' ? 1 : 0;
      const nextVal = Math.max(minVal, Math.min(playerCount, prev[key] + delta));
      return { ...prev, [key]: nextVal };
    });
  };

  const toggleTrait = (key: StartingTrait) => {
    setTraitConfig((prev) => {
      const nextEnabled = !prev[key].enabled;
      const nextWeight = nextEnabled && prev[key].weight === 0 ? 10 : prev[key].weight;
      return {
        ...prev,
        [key]: { enabled: nextEnabled, weight: nextWeight },
      };
    });
  };

  const setTraitWeight = (key: StartingTrait, raw: string) => {
    const num = Math.max(0, Math.min(1000, Number(raw.replace(/\D/g, '')) || 0));
    setTraitConfig((prev) => ({
      ...prev,
      [key]: { ...prev[key], weight: num },
    }));
  };

  const updateItemPrice = (itemId: ItemId, nextPrice: number) => {
    const clamped = Math.max(0, Math.min(99, Math.round(nextPrice)));
    setPriceConfig((prev) => {
      const next: PriceConfig = {
        ...prev,
        items: { ...prev.items, [itemId]: clamped },
      };
      onPriceConfigChange?.(next);
      return next;
    });
  };

  const updateInformantPrice = (infType: InformantActionType, nextPrice: number) => {
    const clamped = Math.max(0, Math.min(99, Math.round(nextPrice)));
    setPriceConfig((prev) => {
      const next: PriceConfig = {
        ...prev,
        informant: { ...prev.informant, [infType]: clamped },
      };
      onPriceConfigChange?.(next);
      return next;
    });
  };

  const resetPrices = () => {
    const next = structuredClone(DEFAULT_PRICE_CONFIG);
    setPriceConfig(next);
    onPriceConfigChange?.(next);
  };

  const handleStartLocal = () => {
    if (!isValidRoles || !isValidTraits) return;
    const activeNames = names.slice(0, playerCount).map((n, i) => {
      const trimmed = n.trim();
      if (trimmed) return trimmed;
      return mode === 'solo' && i === 0 ? 'あなた' : `プレイヤー${i + 1}`;
    });
    onStartLocalGame({
      mode,
      playerNames: activeNames,
      roles,
      traitConfig,
      priceConfig,
      startPhase,
      dayDurationSec,
    });
  };

  const handleCreateRoom = () => {
    if (!isValidRoles || !isValidTraits || !isCreatePasscodeValid || !myOnlineName.trim()) return;
    onCreateOnlineRoom({
      playerName: myOnlineName.trim(),
      passcode: createPasscode,
      maxPlayers: playerCount,
      roles,
      traitConfig,
      priceConfig,
      startPhase,
      dayDurationSec,
    });
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinRoomNumber.trim() || !myOnlineName.trim() || !isJoinPasscodeValid) return;
    onJoinOnlineRoom({
      roomNumber: joinRoomNumber.trim(),
      playerName: myOnlineName.trim(),
      passcode: joinPasscode,
    });
  };

  return (
    <div className="min-h-screen bg-[#1e1713] text-[#f5efe8] relative flex flex-col">
      {/* Full-viewport 16-bit fantasy town & castle background with warm hearth glow */}
      <div className="fixed inset-0 pointer-events-none z-0">
        {!bgError ? (
          <img
            src={PIXEL_TITLE_BG_URL}
            alt="ファンタジーギルドの城下町"
            referrerPolicy="no-referrer"
            onError={() => setBgError(true)}
            className="w-full h-full object-cover opacity-72 pixel-art"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-amber-900/40 via-[#241b15] to-[#1e1713]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#241912]/38 via-[#1e1611]/55 to-[#1a130f]/82" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.16),transparent_65%)]" />
      </div>

      {/* Top Bar */}
      <header className="relative z-10 border-b-2 border-amber-200/15 bg-[#221a15]/78 backdrop-blur-xs">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-13 flex items-center justify-between gap-6">
          <div className="font-display text-xl font-bold tracking-wider text-amber-200 pixel-text-shadow whitespace-nowrap shrink-0">
            人狼Quest
          </div>
          <nav className="hidden sm:flex items-center gap-6 text-sm text-amber-100/80">
            <button
              type="button"
              onClick={onOpenRules}
              className="hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              ルール・役職・アイテム
            </button>
          </nav>
          <button
            type="button"
            onClick={onOpenRules}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-amber-100 bg-amber-950/50 hover:bg-amber-900/55 border-2 border-amber-200/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-300" />
            <span>ルールを見る</span>
          </button>
        </div>
      </header>

      {/* Main Centered Compact Setup */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-4">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left Pixel-Art RPG Hero (no role descriptions) */}
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-display text-amber-300 tracking-wider">
              昼 1ターン · 夜 3ターン · 心理戦RPG
            </p>
            <h1 className="font-display text-5xl sm:text-6xl font-bold leading-tight text-amber-50 pixel-text-shadow [text-wrap:balance]">
              人狼Quest
            </h1>
            <p className="text-sm text-stone-200 leading-relaxed">
              夜の行動と昼の会議で駆け引きするドット絵風ブラウザ人狼ゲーム。詳しいルールや役職はルール画面から確認できます。
            </p>

            {/* Pixel-Art Role Cast Preview Strip (titles only, no descriptions) */}
            <div className="grid grid-cols-4 gap-2 pt-1 max-w-xs">
              {(['adventurer', 'werewolf', 'accomplice', 'vampire'] as const).map((r) => (
                <div key={r} className="flex flex-col items-center gap-1">
                  <RoleArtwork role={r} sizeClass="w-14 h-14" />
                  <span className="font-display text-[11px] text-amber-100 whitespace-nowrap">
                    {ROLE_LABELS[r]}
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={onOpenRules}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-amber-950/50 hover:bg-amber-900/55 border-2 border-amber-200/25 rounded-lg text-amber-200 transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>ルールを見る</span>
            </button>
          </div>

          {/* Right Compact Setup Card */}
          <div className="lg:col-span-7 bg-[#2a201a]/90 backdrop-blur-sm border-2 border-amber-200/20 pixel-frame rounded-xl p-5 space-y-3.5">
            {/* Mode Switch */}
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#19130f] rounded-lg border border-white/10">
              <button
                type="button"
                onClick={() => setMode('solo')}
                className={`py-2 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'solo'
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                ソロ (vs CPU)
              </button>
              <button
                type="button"
                onClick={() => setMode('pass_and_play')}
                className={`py-2 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'pass_and_play'
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                交代制 (1端末)
              </button>
              <button
                type="button"
                onClick={() => setMode('online')}
                className={`py-2 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'online'
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                オンライン部屋
              </button>
            </div>

            {mode === 'online' && (
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#19130f] rounded-lg border border-white/10">
                <button
                  type="button"
                  onClick={() => setOnlineTab('create')}
                  className={`py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    onlineTab === 'create'
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  部屋を立てる
                </button>
                <button
                  type="button"
                  onClick={() => setOnlineTab('join')}
                  className={`py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    onlineTab === 'join'
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  入室 / 再入室
                </button>
              </div>
            )}

            {roomError && mode === 'online' && (
              <div className="p-2.5 rounded-lg bg-red-950/50 border border-red-500/30 text-xs text-red-200">
                {roomError}
              </div>
            )}

            {/* ONLINE JOIN / RE-ENTRY VIEW */}
            {mode === 'online' && onlineTab === 'join' ? (
              <form onSubmit={handleJoinRoom} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">部屋番号</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={joinRoomNumber}
                      onChange={(e) =>
                        setJoinRoomNumber(e.target.value.replace(/\D/g, '').slice(0, 3))
                      }
                      placeholder="例: 01"
                      maxLength={3}
                      className="w-full px-3 py-2 text-xs font-mono-num bg-[#19130f] border border-white/10 rounded-md text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">プレイヤー名</label>
                    <input
                      type="text"
                      value={myOnlineName}
                      onChange={(e) => setMyOnlineName(e.target.value)}
                      placeholder="名前"
                      maxLength={14}
                      className="w-full px-3 py-2 text-xs bg-[#19130f] border border-white/10 rounded-md text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      3桁パスワード
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={joinPasscode}
                      onChange={(e) =>
                        setJoinPasscode(e.target.value.replace(/\D/g, '').slice(0, 3))
                      }
                      placeholder="数字3桁"
                      maxLength={3}
                      className="w-full px-3 py-2 text-xs font-mono-num bg-[#19130f] border border-white/10 rounded-md text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                {/* Active Rooms Picker */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>部屋一覧（クリックで部屋番号入力）</span>
                    <button
                      type="button"
                      onClick={fetchRooms}
                      className="inline-flex items-center gap-1 hover:text-amber-300 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${loadingRooms ? 'animate-spin' : ''}`} />
                      <span>更新</span>
                    </button>
                  </div>
                  <div className="max-h-32 overflow-y-auto divide-y divide-white/10 bg-[#19130f] border border-white/10 rounded-lg">
                    {activeRooms.length === 0 ? (
                      <div className="px-3 py-3 text-center text-xs text-slate-500">
                        現在立っている部屋はありません
                      </div>
                    ) : (
                      activeRooms.map((r) => (
                        <button
                          key={r.roomNumber}
                          type="button"
                          onClick={() => setJoinRoomNumber(r.roomNumber)}
                          className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-white/5 cursor-pointer ${
                            joinRoomNumber === r.roomNumber ? 'bg-amber-500/10' : ''
                          }`}
                        >
                          <span>
                            <strong className="font-mono-num text-amber-300 mr-2">
                              部屋 {r.roomNumber}
                            </strong>
                            ホスト: {r.hostName}
                          </span>
                          <span className="text-slate-400 font-mono-num">
                            {r.status === 'LOBBY'
                              ? `待機 ${r.playerCount}/${r.maxPlayers}`
                              : r.status === 'PLAYING'
                                ? '対戦中（再入室可）'
                                : '終了'}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!joinRoomNumber.trim() || !myOnlineName.trim() || !isJoinPasscodeValid}
                  className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <DoorOpen className="w-4 h-4" />
                  <span>パスワードで入室・再入室</span>
                </button>
              </form>
            ) : (
              /* SHARED CONFIGURATION */
              <div className="space-y-3">
                {mode === 'online' && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">
                        ホスト名
                      </label>
                      <input
                        type="text"
                        value={myOnlineName}
                        onChange={(e) => setMyOnlineName(e.target.value)}
                        maxLength={14}
                        className="w-full px-3 py-1.5 text-xs bg-[#19130f] border border-white/10 rounded-md text-white focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">
                        パスワード（数字3桁）
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={createPasscode}
                        onChange={(e) =>
                          setCreatePasscode(e.target.value.replace(/\D/g, '').slice(0, 3))
                        }
                        placeholder="例: 123"
                        maxLength={3}
                        className="w-full px-3 py-1.5 text-xs font-mono-num bg-[#19130f] border border-white/10 rounded-md text-white focus:outline-none focus:border-amber-400"
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-300 inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-amber-300" />
                      人数
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePlayerCountChange(playerCount - 1)}
                      disabled={playerCount <= 4}
                      className="w-7 h-7 rounded bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/10 text-xs font-mono-num cursor-pointer"
                    >
                      -
                    </button>
                    <span className="w-6 text-center font-mono-num text-sm font-bold">
                      {playerCount}
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePlayerCountChange(playerCount + 1)}
                      disabled={playerCount >= 10}
                      className="w-7 h-7 rounded bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/10 text-xs font-mono-num cursor-pointer"
                    >
                      +
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowTraitEditor((v) => !v)}
                      className="px-2.5 py-1 rounded-md border border-white/10 bg-[#19130f] hover:border-amber-400/50 text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3 h-3 text-sky-300" />
                      <span>特性・確率</span>
                      {showTraitEditor ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowPriceEditor((v) => !v)}
                      className="px-2.5 py-1 rounded-md border border-white/10 bg-[#19130f] hover:border-amber-400/50 text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Coins className="w-3 h-3 text-amber-300" />
                      <span>値段設定</span>
                      {showPriceEditor ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </button>

                    <select
                      value={dayDurationSec}
                      onChange={(e) => setDayDurationSec(Number(e.target.value))}
                      aria-label="昼の会議時間"
                      className="px-2 py-1 text-xs font-mono-num bg-[#19130f] border border-white/10 rounded-md text-slate-200 focus:outline-none focus:border-amber-400 cursor-pointer"
                    >
                      <option value={30}>昼 30秒</option>
                      <option value={60}>昼 60秒</option>
                      <option value={90}>昼 90秒</option>
                      <option value={120}>昼 120秒</option>
                      <option value={180}>昼 180秒</option>
                    </select>

                    <div className="flex items-center gap-0.5 p-0.5 bg-[#19130f] rounded-md border border-white/10">
                      <button
                        type="button"
                        onClick={() => setStartPhase('NIGHT')}
                        className={`px-2 py-1 text-xs rounded cursor-pointer ${
                          startPhase === 'NIGHT' ? 'bg-slate-700 text-white' : 'text-slate-400'
                        }`}
                      >
                        夜開始
                      </button>
                      <button
                        type="button"
                        onClick={() => setStartPhase('DAY')}
                        className={`px-2 py-1 text-xs rounded cursor-pointer ${
                          startPhase === 'DAY' ? 'bg-slate-700 text-white' : 'text-slate-400'
                        }`}
                      >
                        昼開始
                      </button>
                    </div>
                  </div>
                </div>

                {/* Role Counts */}
                <div className="grid grid-cols-4 gap-2">
                  <CompactRoleBox
                    label="冒険者"
                    count={roles.adventurer}
                    min={1}
                    onMinus={() => adjustRole('adventurer', -1)}
                    onPlus={() => adjustRole('adventurer', 1)}
                  />
                  <CompactRoleBox
                    label="人狼"
                    count={roles.werewolf}
                    min={1}
                    onMinus={() => adjustRole('werewolf', -1)}
                    onPlus={() => adjustRole('werewolf', 1)}
                  />
                  <CompactRoleBox
                    label="共犯者"
                    count={roles.accomplice}
                    min={0}
                    onMinus={() => adjustRole('accomplice', -1)}
                    onPlus={() => adjustRole('accomplice', 1)}
                  />
                  <CompactRoleBox
                    label="吸血鬼"
                    count={roles.vampire}
                    min={0}
                    onMinus={() => adjustRole('vampire', -1)}
                    onPlus={() => adjustRole('vampire', 1)}
                  />
                </div>

                {/* Expandable Trait Adoption & Probability Editor */}
                {showTraitEditor && (
                  <div className="p-3 rounded-lg bg-[#19130f] border border-white/10 space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>冒険者ランダム特性（採用 & 出現割合）</span>
                      <span className="font-mono-num">
                        合計比率: {enabledTraitTotal}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {TRAIT_KEYS.map((key) => {
                        const opt = traitConfig[key];
                        const pct =
                          opt.enabled && enabledTraitTotal > 0
                            ? Math.round((opt.weight / enabledTraitTotal) * 100)
                            : 0;
                        return (
                          <div
                            key={key}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[#2a201a] border border-white/10 text-xs"
                          >
                            <label className="inline-flex items-center gap-2 cursor-pointer min-w-0">
                              <input
                                type="checkbox"
                                checked={opt.enabled}
                                onChange={() => toggleTrait(key)}
                                className="accent-amber-500 cursor-pointer"
                              />
                              <TraitArtwork trait={key} sizeClass="w-6 h-6" className="rounded" />
                              <span
                                className={`truncate ${
                                  opt.enabled ? 'text-slate-100' : 'text-slate-500 line-through'
                                }`}
                              >
                                {TRAIT_LABELS[key]}
                              </span>
                            </label>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <input
                                type="text"
                                inputMode="numeric"
                                disabled={!opt.enabled}
                                value={opt.weight}
                                onChange={(e) => setTraitWeight(key, e.target.value)}
                                className="w-12 px-1.5 py-0.5 text-right font-mono-num bg-[#19130f] border border-white/10 rounded text-white disabled:opacity-40"
                                aria-label={`${TRAIT_LABELS[key]}の出現割合`}
                              />
                              <span className="w-9 text-right font-mono-num text-amber-300">
                                {pct}%
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {!isValidTraits && (
                      <p className="text-xs text-red-400">
                        少なくとも1つの特性を採用し、割合を1以上にしてください。
                      </p>
                    )}
                  </div>
                )}

                {/* Expandable Price Editor */}
                {showPriceEditor && (
                  <div className="p-3 rounded-lg bg-[#19130f] border border-white/10 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-300 font-medium">
                        夜店・情報屋の値段設定（デフォルト維持）
                      </span>
                      <button
                        type="button"
                        onClick={resetPrices}
                        className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>デフォルトに戻す</span>
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[11px] text-slate-400">夜店アイテム</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {Object.values(ITEM_CATALOG).map((item) => {
                          const val = priceConfig.items[item.id];
                          return (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[#2a201a] border border-white/10 text-xs"
                            >
                              <span className="text-slate-100 truncate">{item.name}</span>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={val <= 0}
                                  onClick={() => updateItemPrice(item.id, val - 1)}
                                  className="w-6 h-6 rounded bg-white/5 hover:bg-white/10 disabled:opacity-35 border border-white/10 font-mono-num cursor-pointer"
                                  aria-label={`${item.name}の値段を下げる`}
                                >
                                  -
                                </button>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={val}
                                  onChange={(e) =>
                                    updateItemPrice(
                                      item.id,
                                      Number(e.target.value.replace(/\D/g, '')) || 0
                                    )
                                  }
                                  className="w-10 px-1 py-0.5 text-center font-mono-num bg-[#19130f] border border-white/10 rounded text-amber-300"
                                  aria-label={`${item.name}の値段`}
                                />
                                <button
                                  type="button"
                                  disabled={val >= 99}
                                  onClick={() => updateItemPrice(item.id, val + 1)}
                                  className="w-6 h-6 rounded bg-white/5 hover:bg-white/10 disabled:opacity-35 border border-white/10 font-mono-num cursor-pointer"
                                  aria-label={`${item.name}の値段を上げる`}
                                >
                                  +
                                </button>
                                <span className="text-[11px] text-slate-400">ドル</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1 border-t border-white/10">
                      <div className="text-[11px] text-slate-400">情報屋</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {(['investigate', 'accomplice_eye', 'grave_rob'] as const).map(
                          (infKey) => {
                            const val = priceConfig.informant[infKey];
                            return (
                              <div
                                key={infKey}
                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[#2a201a] border border-white/10 text-xs"
                              >
                                <span className="text-slate-100 truncate">
                                  {INFORMANT_LABELS[infKey]}
                                </span>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    disabled={val <= 0}
                                    onClick={() => updateInformantPrice(infKey, val - 1)}
                                    className="w-6 h-6 rounded bg-white/5 hover:bg-white/10 disabled:opacity-35 border border-white/10 font-mono-num cursor-pointer"
                                    aria-label={`${INFORMANT_LABELS[infKey]}の値段を下げる`}
                                  >
                                    -
                                  </button>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={val}
                                    onChange={(e) =>
                                      updateInformantPrice(
                                        infKey,
                                        Number(e.target.value.replace(/\D/g, '')) || 0
                                      )
                                    }
                                    className="w-10 px-1 py-0.5 text-center font-mono-num bg-[#19130f] border border-white/10 rounded text-amber-300"
                                    aria-label={`${INFORMANT_LABELS[infKey]}の値段`}
                                  />
                                  <button
                                    type="button"
                                    disabled={val >= 99}
                                    onClick={() => updateInformantPrice(infKey, val + 1)}
                                    className="w-6 h-6 rounded bg-white/5 hover:bg-white/10 disabled:opacity-35 border border-white/10 font-mono-num cursor-pointer"
                                    aria-label={`${INFORMANT_LABELS[infKey]}の値段を上げる`}
                                  >
                                    +
                                  </button>
                                  <span className="text-[11px] text-slate-400">ドル</span>
                                </div>
                              </div>
                            );
                          }
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {!isValidRoles && (
                  <p className="text-xs text-red-400">
                    役職の合計（{totalRoles}人）を参加人数（{playerCount}人）に合わせてください。
                  </p>
                )}

                {mode !== 'online' && (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                    {Array.from({ length: playerCount }).map((_, idx) => (
                      <input
                        key={idx}
                        type="text"
                        value={names[idx]}
                        maxLength={14}
                        onChange={(e) => {
                          const next = [...names];
                          next[idx] = e.target.value;
                          setNames(next);
                        }}
                        placeholder={`P${idx + 1}`}
                        className="px-2.5 py-1.5 text-xs bg-[#19130f] border border-white/10 rounded text-slate-100 focus:outline-none focus:border-amber-400"
                      />
                    ))}
                  </div>
                )}

                {mode === 'online' ? (
                  <button
                    type="button"
                    disabled={
                      !isValidRoles || !isValidTraits || !isCreatePasscodeValid || !myOnlineName.trim()
                    }
                    onClick={handleCreateRoom}
                    className="w-full py-2.5 px-5 bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>部屋を作成する</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!isValidRoles || !isValidTraits}
                    onClick={handleStartLocal}
                    className="w-full py-2.5 px-5 bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>ゲーム開始</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

interface CompactRoleBoxProps {
  label: string;
  count: number;
  min: number;
  onMinus: () => void;
  onPlus: () => void;
}

const CompactRoleBox: React.FC<CompactRoleBoxProps> = ({
  label,
  count,
  min,
  onMinus,
  onPlus,
}) => (
  <div className="p-2 rounded-lg bg-[#19130f] border border-white/10 flex flex-col items-center gap-1">
    <span className="text-xs text-slate-300 font-medium">{label}</span>
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={onMinus}
        disabled={count <= min}
        className="w-6 h-6 rounded bg-white/5 hover:bg-white/10 disabled:opacity-35 border border-white/10 text-xs font-mono-num cursor-pointer"
      >
        -
      </button>
      <span className="w-4 text-center font-mono-num text-sm font-bold text-white">
        {count}
      </span>
      <button
        type="button"
        onClick={onPlus}
        className="w-6 h-6 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-mono-num cursor-pointer"
      >
        +
      </button>
    </div>
  </div>
);
