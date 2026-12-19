import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_PRICE_CONFIG,
  DEFAULT_TRAIT_CONFIG,
  GameSettings,
  GameState,
  ItemId,
  OnlineRoomLobby,
  PhaseType,
  PriceConfig,
  RoleConfig,
  TraitConfig,
  VoicePeerInfo,
  VoiceSignalPayload,
} from './types/game';
import {
  addChatMessage,
  applyGoodPersonGift,
  clearPlayerAction,
  createInitialGameState,
  getPhaseLabel,
  queuePlayerAction,
} from './engine/gameLogic';
import { applyCpuDayChats } from './engine/aiAgent';
import {
  forceTransitionDayToNight,
  markPlayerEndSelection,
  runCpuOnlySimultaneousTurn,
} from './engine/turnResolver';
import { TitleSetupScreen } from './components/TitleSetupScreen';
import { RulesModal } from './components/RulesModal';
import { PrivacyScreen } from './components/PrivacyScreen';
import { GoodPersonSetupScreen } from './components/GoodPersonSetupScreen';
import { OnlineLobbyScreen } from './components/OnlineLobbyScreen';
import { GameBoard } from './components/GameBoard';
import { GameOverScreen } from './components/GameOverScreen';
import { DramaticCue, DramaticOverlay } from './components/DramaticOverlay';
import { useVoiceChat } from './hooks/useVoiceChat';
import { VoiceChatBar } from './components/VoiceChatBar';
import { sound } from './utils/sound';

const INITIAL_SETTINGS: GameSettings = {
  mode: 'solo',
  playerNames: ['あなた', 'アレン', 'セリア', 'ガルド', 'リリス', 'バルド'],
  roles: {
    adventurer: 3,
    werewolf: 1,
    accomplice: 1,
    vampire: 1,
  },
  traitConfig: DEFAULT_TRAIT_CONFIG,
  priceConfig: DEFAULT_PRICE_CONFIG,
  startPhase: 'NIGHT',
  dayDurationSec: 90,
};

export default function App() {
  const [settings, setSettings] = useState<GameSettings>(INITIAL_SETTINGS);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [onlineLobby, setOnlineLobby] = useState<OnlineRoomLobby | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [lastRoomHint, setLastRoomHint] = useState<{
    roomNumber: string;
    playerName: string;
  } | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [dramaticCue, setDramaticCue] = useState<DramaticCue>(null);
  const [voicePeers, setVoicePeers] = useState<VoicePeerInfo[]>([]);
  const [voiceSignalQueue, setVoiceSignalQueue] = useState<
    Array<{ from: string; signal: VoiceSignalPayload }>
  >([]);

  const wsRef = useRef<WebSocket | null>(null);
  const lastCueKeyRef = useRef<string>('');
  const revealedPlayersRef = useRef<Set<string>>(new Set());
  const prevAliveMapRef = useRef<Record<string, boolean>>({});

  // Trigger Role Reveal at game start and dramatic transition overlays on Self-Death, Day, Night, and Victory
  useEffect(() => {
    if (!gameState) {
      lastCueKeyRef.current = '';
      revealedPlayersRef.current.clear();
      prevAliveMapRef.current = {};
      return;
    }

    const prevAliveMap = prevAliveMapRef.current;

    const viewerPlayer =
      gameState.settings.mode === 'online'
        ? gameState.players.find((p) => p.id === gameState.viewerPlayerId)
        : gameState.settings.mode === 'solo'
          ? gameState.players[0]
          : gameState.players.find(
              (p) => p.id === gameState.turnOrder[gameState.activeTurnIndex]
            );

    const justSelfDied = Boolean(
      viewerPlayer && prevAliveMap[viewerPlayer.id] === true && !viewerPlayer.alive
    );

    const nextAliveMap: Record<string, boolean> = {};
    for (const p of gameState.players) {
      nextAliveMap[p.id] = p.alive;
    }
    prevAliveMapRef.current = nextAliveMap;

    if (gameState.screen === 'GAME_OVER' && gameState.winner) {
      const vKey = `VICTORY_${gameState.winner.faction}_${gameState.cycle}`;
      if (lastCueKeyRef.current !== vKey) {
        lastCueKeyRef.current = vKey;
        sound.playVictory();
        setDramaticCue({ kind: 'VICTORY', winner: gameState.winner });
      }
      return;
    }

    if (gameState.screen === 'PLAYING') {
      if (
        viewerPlayer &&
        viewerPlayer.isHuman &&
        viewerPlayer.alive &&
        !revealedPlayersRef.current.has(viewerPlayer.id)
      ) {
        revealedPlayersRef.current.add(viewerPlayer.id);
        lastCueKeyRef.current = `${gameState.phase}_${gameState.cycle}`;
        const fellowWolfNames =
          viewerPlayer.role === 'werewolf'
            ? gameState.players
                .filter(
                  (p) =>
                    p.id !== viewerPlayer.id &&
                    (gameState.settings.mode === 'online'
                      ? gameState.knownWerewolfIds?.includes(p.id)
                      : p.role === 'werewolf')
                )
                .map((p) => p.name)
            : [];
        sound.playPhaseShift();
        setDramaticCue({
          kind: 'ROLE_REVEAL',
          cycle: gameState.cycle,
          phase: gameState.phase,
          player: viewerPlayer,
          fellowWolfNames,
        });
        return;
      }

      if (justSelfDied && viewerPlayer) {
        lastCueKeyRef.current = `${gameState.phase}_${gameState.cycle}`;
        sound.playDeath();
        setDramaticCue({
          kind: 'DEATH',
          isSelf: true,
          playerName: viewerPlayer.name,
          cycle: gameState.cycle,
          phaseLabel: getPhaseLabel(gameState.phase, gameState.nightTurn),
          deathReason: viewerPlayer.deathReason,
        });
        return;
      }

      if (gameState.phase === 'DAY') {
        const dKey = `DAY_${gameState.cycle}`;
        if (lastCueKeyRef.current !== dKey) {
          lastCueKeyRef.current = dKey;
          sound.playPhaseShift();
          setDramaticCue({ kind: 'DAY', cycle: gameState.cycle });
        }
      } else if (gameState.phase === 'NIGHT' && gameState.nightTurn === 1) {
        const nKey = `NIGHT_${gameState.cycle}`;
        if (lastCueKeyRef.current !== nKey) {
          lastCueKeyRef.current = nKey;
          sound.playPhaseShift();
          setDramaticCue({ kind: 'NIGHT', cycle: gameState.cycle });
        }
      }
    }
  }, [gameState]);

  const ensureSocket = useCallback((): Promise<WebSocket> => {
    const existing = wsRef.current;
    if (existing && existing.readyState === WebSocket.OPEN) {
      return Promise.resolve(existing);
    }
    return new Promise((resolve, reject) => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = socket;

      socket.onopen = () => resolve(socket);
      socket.onerror = () => {
        setRoomError('サーバーとの接続に失敗しました。');
        reject(new Error('WebSocket connection error'));
      };
      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data as string) as Record<string, unknown>;
          if (data.type === 'room:error') {
            setRoomError(String(data.message ?? 'エラーが発生しました。'));
          } else if (data.type === 'room:lobby') {
            const lobby = data.lobby as OnlineRoomLobby;
            setRoomError(null);
            setOnlineLobby(lobby);
            setGameState(null);
            setLastRoomHint({ roomNumber: lobby.roomNumber, playerName: lobby.myName });
          } else if (data.type === 'game:state') {
            const state = data.state as GameState;
            setRoomError(null);
            setOnlineLobby(null);
            setGameState((prev) => {
              if (!prev || (prev.screen === 'GAME_OVER' && state.screen !== 'GAME_OVER')) {
                revealedPlayersRef.current.clear();
                lastCueKeyRef.current = '';
                prevAliveMapRef.current = {};
              }
              return state;
            });
          } else if (data.type === 'room:left') {
            setOnlineLobby(null);
            setGameState(null);
            setVoicePeers([]);
            setVoiceSignalQueue([]);
          } else if (data.type === 'voice:peers') {
            setVoicePeers((data.peers as VoicePeerInfo[]) ?? []);
          } else if (data.type === 'voice:signal') {
            const from = typeof data.from === 'string' ? data.from : '';
            const signal = data.signal as VoiceSignalPayload | undefined;
            if (from && signal) {
              setVoiceSignalQueue((prev) => [...prev, { from, signal }]);
            }
          }
        } catch {
          // Ignore malformed frame
        }
      };
      socket.onclose = () => {
        if (wsRef.current === socket) {
          wsRef.current = null;
          setVoicePeers([]);
          setVoiceSignalQueue([]);
        }
      };
    });
  }, []);

  useEffect(() => {
    return () => {
      wsRef.current?.close();
    };
  }, []);

  const sendWs = useCallback(
    async (payload: unknown) => {
      try {
        const socket = await ensureSocket();
        socket.send(JSON.stringify(payload));
      } catch {
        // Handled by roomError
      }
    },
    [ensureSocket]
  );

  const consumeVoiceSignals = useCallback(() => {
    setVoiceSignalQueue([]);
  }, []);

  const isOnlineRoomActive = Boolean(
    onlineLobby || gameState?.settings.mode === 'online'
  );
  const myOnlineName =
    onlineLobby?.myName ??
    gameState?.players.find((p) => p.id === gameState.viewerPlayerId)?.name ??
    lastRoomHint?.playerName ??
    '';

  const voice = useVoiceChat({
    active: isOnlineRoomActive,
    myName: myOnlineName,
    gameState,
    sendWs,
    incomingPeers: voicePeers,
    signalQueue: voiceSignalQueue,
    onConsumeSignals: consumeVoiceSignals,
  });

  const handleToggleMute = () => {
    const next = !muted;
    sound.muted = next;
    setMuted(next);
  };

  const handleStartLocalGame = (nextSettings: GameSettings) => {
    sound.playPhaseShift();
    setSettings(nextSettings);
    setOnlineLobby(null);
    setDramaticCue(null);
    lastCueKeyRef.current = '';
    revealedPlayersRef.current.clear();
    prevAliveMapRef.current = {};
    let initial = createInitialGameState(nextSettings);
    if (initial.screen === 'PLAYING' && initial.phase === 'DAY') {
      initial = applyCpuDayChats(initial);
    }
    setGameState(initial);
  };

  const handleCreateOnlineRoom = (params: {
    playerName: string;
    passcode: string;
    maxPlayers: number;
    roles: RoleConfig;
    traitConfig: TraitConfig;
    priceConfig: PriceConfig;
    startPhase: PhaseType;
    dayDurationSec: number;
  }) => {
    setRoomError(null);
    setSettings((prev) => ({
      ...prev,
      mode: 'online',
      roles: params.roles,
      traitConfig: params.traitConfig,
      priceConfig: params.priceConfig,
      startPhase: params.startPhase,
      dayDurationSec: params.dayDurationSec,
    }));
    sendWs({ type: 'room:create', ...params });
  };

  const handleJoinOnlineRoom = (params: {
    roomNumber: string;
    playerName: string;
    passcode: string;
  }) => {
    setRoomError(null);
    setLastRoomHint({ roomNumber: params.roomNumber, playerName: params.playerName });
    sendWs({ type: 'room:join', ...params });
  };

  const handleLeaveOnline = () => {
    sound.playClick();
    voice.leaveVoice();
    setVoicePeers([]);
    setVoiceSignalQueue([]);
    if (onlineLobby) {
      sendWs({ type: 'room:leave' });
    } else {
      wsRef.current?.close();
      wsRef.current = null;
      setGameState(null);
      setOnlineLobby(null);
    }
  };

  const handlePlayAgain = () => {
    sound.playPhaseShift();
    setDramaticCue(null);
    lastCueKeyRef.current = '';
    revealedPlayersRef.current.clear();
    prevAliveMapRef.current = {};
    if (gameState?.settings.mode === 'online') {
      sendWs({ type: 'room:rematch' });
    } else {
      let initial = createInitialGameState(settings);
      if (initial.screen === 'PLAYING' && initial.phase === 'DAY') {
        initial = applyCpuDayChats(initial);
      }
      setGameState(initial);
    }
  };

  const handleReturnTitle = () => {
    sound.playClick();
    setDramaticCue(null);
    revealedPlayersRef.current.clear();
    prevAliveMapRef.current = {};
    if (gameState?.settings.mode === 'online' || onlineLobby) {
      handleLeaveOnline();
      return;
    }
    setGameState(null);
  };

  const handleDismissCue = useCallback(() => {
    if (dramaticCue?.kind === 'ROLE_REVEAL') {
      setGameState((prev) => {
        if (
          !prev ||
          prev.settings.mode === 'online' ||
          prev.phase !== 'DAY' ||
          !prev.dayEndsAt
        ) {
          return prev;
        }
        const durationSec = prev.settings.dayDurationSec ?? 90;
        return { ...prev, dayEndsAt: Date.now() + durationSec * 1000 };
      });
    }
    setDramaticCue(null);
  }, [dramaticCue]);

  // Local Day Countdown auto-transition to Night (solo & pass-and-play)
  useEffect(() => {
    if (
      !gameState ||
      gameState.settings.mode === 'online' ||
      gameState.phase !== 'DAY' ||
      !gameState.dayEndsAt ||
      gameState.winner ||
      gameState.screen === 'GAME_OVER' ||
      dramaticCue !== null
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setGameState((prev) => {
        if (
          !prev ||
          prev.settings.mode === 'online' ||
          prev.phase !== 'DAY' ||
          !prev.dayEndsAt ||
          prev.winner ||
          prev.screen === 'GAME_OVER'
        ) {
          return prev;
        }
        if (Date.now() >= prev.dayEndsAt) {
          return forceTransitionDayToNight(prev);
        }
        return prev;
      });
    }, 250);

    return () => window.clearInterval(timer);
  }, [gameState, dramaticCue]);

  // Auto-advance simultaneous turns in local spectator mode when no alive human remains
  useEffect(() => {
    if (
      !gameState ||
      gameState.settings.mode === 'online' ||
      gameState.screen !== 'PLAYING' ||
      gameState.winner ||
      dramaticCue !== null
    ) {
      return;
    }
    const aliveHumans = gameState.players.filter((p) => p.isHuman && p.alive);
    if (aliveHumans.length > 0) return;

    const timer = window.setTimeout(() => {
      setGameState((prev) => {
        if (!prev || prev.screen !== 'PLAYING' || prev.winner) return prev;
        const stillHumans = prev.players.filter((p) => p.isHuman && p.alive);
        if (stillHumans.length > 0) return prev;
        return runCpuOnlySimultaneousTurn(prev);
      });
    }, 950);

    return () => window.clearTimeout(timer);
  }, [gameState, dramaticCue]);

  const handleFastForwardEnd = () => {
    setGameState((prev) => {
      if (!prev) return prev;
      let curr = prev;
      let safety = 0;
      while (!curr.winner && safety < 200) {
        curr = runCpuOnlySimultaneousTurn(curr);
        safety += 1;
      }
      return curr;
    });
  };

  if (onlineLobby && !gameState) {
    return (
      <>
        <OnlineLobbyScreen
          lobby={onlineLobby}
          errorMessage={roomError}
          voice={voice}
          onStartGame={() => {
            sound.playPhaseShift();
            lastCueKeyRef.current = '';
            sendWs({ type: 'room:start' });
          }}
          onLeaveRoom={handleLeaveOnline}
          onOpenRules={() => setRulesOpen(true)}
        />
        <RulesModal
          open={rulesOpen}
          priceConfig={onlineLobby.priceConfig ?? settings.priceConfig}
          onClose={() => setRulesOpen(false)}
        />
      </>
    );
  }

  if (!gameState) {
    return (
      <>
        <TitleSetupScreen
          initialSettings={settings}
          roomError={roomError}
          lastRoomHint={lastRoomHint}
          onStartLocalGame={handleStartLocalGame}
          onCreateOnlineRoom={handleCreateOnlineRoom}
          onJoinOnlineRoom={handleJoinOnlineRoom}
          onPriceConfigChange={(priceConfig) =>
            setSettings((prev) => ({ ...prev, priceConfig }))
          }
          onOpenRules={() => setRulesOpen(true)}
        />
        <RulesModal
          open={rulesOpen}
          priceConfig={settings.priceConfig}
          onClose={() => setRulesOpen(false)}
        />
      </>
    );
  }

  if (gameState.screen === 'PASS_PRIVACY') {
    const isGoodPerson = gameState.goodPersonQueue.length > 0;
    const targetId = isGoodPerson
      ? gameState.goodPersonQueue[0]
      : gameState.turnOrder[gameState.activeTurnIndex];
    const targetPlayer =
      gameState.players.find((p) => p.id === targetId) ?? gameState.players[0];

    return (
      <PrivacyScreen
        player={targetPlayer}
        cycle={gameState.cycle}
        phaseLabel={getPhaseLabel(gameState.phase, gameState.nightTurn)}
        isGoodPersonSetup={isGoodPerson}
        onReveal={() => {
          sound.playClick();
          setGameState((prev) => {
            if (!prev) return prev;
            const next = structuredClone(prev);
            next.screen = next.goodPersonQueue.length > 0 ? 'GOOD_PERSON_SETUP' : 'PLAYING';
            return next;
          });
        }}
      />
    );
  }

  if (gameState.screen === 'GOOD_PERSON_SETUP') {
    if (gameState.settings.mode === 'online') {
      const myId = gameState.viewerPlayerId;
      const amIGiver = myId && gameState.goodPersonQueue.includes(myId);
      const myPlayer = gameState.players.find((p) => p.id === myId);
      if (amIGiver && myPlayer) {
        return (
          <div className="min-h-screen bg-[#1e1713] text-[#f5efe8] flex flex-col">
            <div className="max-w-xl w-full mx-auto px-4 pt-4">
              <VoiceChatBar isOnline={true} voice={voice} />
            </div>
            <div className="flex-1">
              <GoodPersonSetupScreen
                giver={myPlayer}
                players={gameState.players}
                onConfirmGift={(_gId, tId) => {
                  sound.playCoin();
                  sendWs({ type: 'game:action', action: { kind: 'goodPersonGift', targetId: tId } });
                }}
              />
            </div>
          </div>
        );
      }
      return (
        <div className="min-h-screen bg-[#1e1713] text-[#f5efe8] flex items-center justify-center p-6">
          <div className="max-w-md w-full space-y-4">
            <VoiceChatBar isOnline={true} voice={voice} />
            <div className="bg-[#2a201a] border border-amber-200/15 rounded-xl p-6 text-center space-y-2">
              <div className="font-display text-lg font-bold text-white">ゲーム準備中...</div>
              <p className="text-xs text-stone-300">
                「お人よし」特性のプレイヤーが1ドルを渡す相手を選択しています。
              </p>
            </div>
          </div>
        </div>
      );
    }

    const giverId = gameState.goodPersonQueue[0];
    const giver = gameState.players.find((p) => p.id === giverId);
    if (giver) {
      return (
        <GoodPersonSetupScreen
          giver={giver}
          players={gameState.players}
          onConfirmGift={(gId, tId) => {
            sound.playCoin();
            setGameState((prev) => {
              if (!prev) return prev;
              let next = applyGoodPersonGift(prev, gId, tId);
              if (next.screen === 'PLAYING' && next.phase === 'DAY') {
                next = applyCpuDayChats(next);
              }
              return next;
            });
          }}
        />
      );
    }
  }

  if (gameState.screen === 'GAME_OVER' && gameState.winner) {
    return (
      <>
        <GameOverScreen
          winner={gameState.winner}
          players={gameState.players}
          cycle={gameState.cycle}
          isOnline={gameState.settings.mode === 'online'}
          voice={voice}
          onPlayAgain={handlePlayAgain}
          onReturnTitle={handleReturnTitle}
        />
        <DramaticOverlay cue={dramaticCue} onDismiss={handleDismissCue} />
      </>
    );
  }

  const isOnline = gameState.settings.mode === 'online';

  return (
    <>
      <GameBoard
        state={gameState}
        muted={muted}
        voice={voice}
        onToggleMute={handleToggleMute}
        onOpenRules={() => setRulesOpen(true)}
        onReturnTitle={handleReturnTitle}
        onWorkPick={(playerId: string, amount: number, cardIndex: number) => {
          if (isOnline) {
            sendWs({ type: 'game:action', action: { kind: 'workPick', cardIndex } });
          } else {
            setGameState((prev) =>
              prev
                ? queuePlayerAction(prev, playerId, {
                    kind: 'workPick',
                    cardIndex,
                    amount,
                  })
                : prev
            );
          }
        }}
        onBuyItem={(playerId: string, itemId: ItemId) => {
          if (isOnline) {
            sendWs({ type: 'game:action', action: { kind: 'buyItem', itemId } });
          } else {
            setGameState((prev) =>
              prev
                ? queuePlayerAction(prev, playerId, { kind: 'buyItem', itemId })
                : prev
            );
          }
        }}
        onInformant={(playerId, infType, targetId) => {
          if (isOnline) {
            sendWs({
              type: 'game:action',
              action: { kind: 'informant', infType, targetId },
            });
          } else {
            setGameState((prev) =>
              prev
                ? queuePlayerAction(prev, playerId, {
                    kind: 'informant',
                    infType,
                    targetId,
                  })
                : prev
            );
          }
        }}
        onUseItem={(playerId, itemUid, targetId) => {
          if (isOnline) {
            sendWs({
              type: 'game:action',
              action: { kind: 'useItem', itemUid, targetId },
            });
          } else {
            setGameState((prev) =>
              prev
                ? queuePlayerAction(prev, playerId, {
                    kind: 'useItem',
                    itemUid,
                    targetId,
                  })
                : prev
            );
          }
        }}
        onTransferItem={(fromId, itemUid, toId) => {
          if (isOnline) {
            sendWs({
              type: 'game:action',
              action: { kind: 'transferItem', itemUid, targetId: toId },
            });
          } else {
            setGameState((prev) =>
              prev
                ? queuePlayerAction(prev, fromId, {
                    kind: 'transferItem',
                    itemUid,
                    targetId: toId,
                  })
                : prev
            );
          }
        }}
        onCancelAction={(playerId) => {
          if (isOnline) {
            sendWs({ type: 'game:action', action: { kind: 'cancelAction' } });
          } else {
            setGameState((prev) => (prev ? clearPlayerAction(prev, playerId) : prev));
          }
        }}
        onEndSelection={(playerId) => {
          if (isOnline) {
            sendWs({ type: 'game:action', action: { kind: 'endSelection' } });
          } else {
            setGameState((prev) => (prev ? markPlayerEndSelection(prev, playerId) : prev));
          }
        }}
        onSendChat={(playerId, text) => {
          if (isOnline) {
            sendWs({ type: 'game:action', action: { kind: 'sendChat', text } });
          } else {
            setGameState((prev) => (prev ? addChatMessage(prev, playerId, text) : prev));
          }
        }}
        onFastForwardEnd={handleFastForwardEnd}
      />
      <RulesModal
        open={rulesOpen}
        priceConfig={gameState.settings.priceConfig}
        onClose={() => setRulesOpen(false)}
      />
      <DramaticOverlay cue={dramaticCue} onDismiss={handleDismissCue} />
    </>
  );
}
