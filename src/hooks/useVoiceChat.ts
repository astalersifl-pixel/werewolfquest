import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameState, Player, VoicePeerInfo, VoiceSignalPayload } from '../types/game';

export type VoiceChannelMode =
  | 'LOBBY'
  | 'DAY_ALIVE'
  | 'NIGHT_MUTED'
  | 'DEAD_CHAMBER'
  | 'POST_GAME';

export interface VoiceChatControls {
  myName: string;
  joined: boolean;
  connecting: boolean;
  error: string | null;
  userMuted: boolean;
  effectiveMuted: boolean;
  lockedByNight: boolean;
  speaking: boolean;
  channelMode: VoiceChannelMode;
  peers: VoicePeerInfo[];
  volume: number;
  deafened: boolean;
  peerVolumes: Record<string, number>;
  joinVoice: () => Promise<void>;
  leaveVoice: () => void;
  toggleMute: () => void;
  setVolume: (volume: number) => void;
  toggleDeafen: () => void;
  setPeerVolume: (playerName: string, volume: number) => void;
}

interface UseVoiceChatParams {
  active: boolean;
  myName: string;
  gameState: GameState | null;
  sendWs: (payload: unknown) => Promise<void>;
  incomingPeers: VoicePeerInfo[];
  signalQueue: Array<{ from: string; signal: VoiceSignalPayload }>;
  onConsumeSignals: () => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

const VOICE_VOLUME_KEY = 'werewolfquest_voice_volume';
const VOICE_PEER_VOLUMES_KEY = 'werewolfquest_voice_peer_volumes';

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 100;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function loadStoredVolume(): number {
  try {
    const raw = window.localStorage.getItem(VOICE_VOLUME_KEY);
    if (raw === null) return 100;
    return clampVolume(Number(raw));
  } catch {
    return 100;
  }
}

function loadStoredPeerVolumes(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(VOICE_PEER_VOLUMES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        out[k] = clampVolume(v);
      }
    }
    return out;
  } catch {
    return {};
  }
}

function findPlayerByName(state: GameState | null, name: string): Player | undefined {
  if (!state) return undefined;
  return state.players.find((p) => p.name === name && p.isHuman);
}

function canSendToPeer(
  myPlayer: Player | undefined,
  peerPlayer: Player | undefined,
  state: GameState | null
): boolean {
  if (!state || state.screen !== 'PLAYING' || state.winner) {
    return true;
  }
  if (!myPlayer) return false;
  if (myPlayer.alive) {
    return state.phase === 'DAY';
  }
  // Dead players can ONLY send audio to other dead human players
  return Boolean(peerPlayer && !peerPlayer.alive);
}

function canHearPeer(
  myPlayer: Player | undefined,
  peerPlayer: Player | undefined,
  state: GameState | null
): boolean {
  if (!state || state.screen !== 'PLAYING' || state.winner) {
    return true;
  }
  if (!myPlayer) return false;
  // Dead players can hear EVERYONE (living players in Day + other dead players)
  if (!myPlayer.alive) {
    return true;
  }
  // Living players are muted at Night and can only hear living players in Day
  if (state.phase === 'NIGHT') {
    return false;
  }
  return Boolean(peerPlayer && peerPlayer.alive);
}

export function useVoiceChat({
  active,
  myName,
  gameState,
  sendWs,
  incomingPeers,
  signalQueue,
  onConsumeSignals,
}: UseVoiceChatParams): VoiceChatControls {
  const [joined, setJoined] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userMuted, setUserMuted] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [volume, setVolumeState] = useState<number>(() => loadStoredVolume());
  const [deafened, setDeafened] = useState(false);
  const [peerVolumes, setPeerVolumes] = useState<Record<string, number>>(() =>
    loadStoredPeerVolumes()
  );

  const volumeRef = useRef(volume);
  const deafenedRef = useRef(deafened);
  const peerVolumesRef = useRef(peerVolumes);
  volumeRef.current = volume;
  deafenedRef.current = deafened;
  peerVolumesRef.current = peerVolumes;

  const localStreamRef = useRef<MediaStream | null>(null);
  const peersMapRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterTimerRef = useRef<number | null>(null);

  const prevPhaseRef = useRef<string | null>(null);
  const prevAliveRef = useRef<boolean | null>(null);
  const lastSentStateRef = useRef<{ muted: boolean; speaking: boolean } | null>(null);

  const myPlayer = useMemo(() => {
    if (!gameState) return undefined;
    if (gameState.viewerPlayerId) {
      return gameState.players.find((p) => p.id === gameState.viewerPlayerId);
    }
    return findPlayerByName(gameState, myName);
  }, [gameState, myName]);

  const inActiveMatch = Boolean(gameState && gameState.screen === 'PLAYING' && !gameState.winner);

  const channelMode: VoiceChannelMode = useMemo(() => {
    if (!gameState) return 'LOBBY';
    if (gameState.screen === 'GAME_OVER' || gameState.winner) return 'POST_GAME';
    if (myPlayer && !myPlayer.alive) return 'DEAD_CHAMBER';
    if (gameState.phase === 'NIGHT') return 'NIGHT_MUTED';
    return 'DAY_ALIVE';
  }, [gameState, myPlayer]);

  const lockedByNight = inActiveMatch && Boolean(myPlayer?.alive) && gameState?.phase === 'NIGHT';
  const effectiveMuted = lockedByNight || userMuted;

  // Auto-mute when entering NIGHT (while alive) or upon DEATH (alive -> false)
  useEffect(() => {
    if (!inActiveMatch || !myPlayer) {
      prevPhaseRef.current = gameState?.phase ?? null;
      prevAliveRef.current = myPlayer?.alive ?? null;
      return;
    }

    const enteredNight =
      prevPhaseRef.current !== 'NIGHT' && gameState?.phase === 'NIGHT' && myPlayer.alive;
    const justDied = prevAliveRef.current === true && myPlayer.alive === false;

    if (enteredNight || justDied) {
      setUserMuted(true);
      setSpeaking(false);
    }

    prevPhaseRef.current = gameState?.phase ?? null;
    prevAliveRef.current = myPlayer.alive;
  }, [inActiveMatch, gameState?.phase, myPlayer]);

  const cleanupMediaAndPeers = useCallback(() => {
    if (meterTimerRef.current !== null) {
      window.clearInterval(meterTimerRef.current);
      meterTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    for (const pc of peersMapRef.current.values()) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.close();
    }
    peersMapRef.current.clear();
    pendingIceRef.current.clear();

    for (const audio of audioElsRef.current.values()) {
      audio.pause();
      audio.srcObject = null;
    }
    audioElsRef.current.clear();

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
  }, []);

  const leaveVoice = useCallback(() => {
    cleanupMediaAndPeers();
    setJoined(false);
    setConnecting(false);
    setSpeaking(false);
    lastSentStateRef.current = null;
    if (active) {
      sendWs({ type: 'voice:leave' });
    }
  }, [active, cleanupMediaAndPeers, sendWs]);

  // Leave voice automatically if room disconnects / exits online mode
  useEffect(() => {
    if (!active && joined) {
      cleanupMediaAndPeers();
      setJoined(false);
      setSpeaking(false);
      lastSentStateRef.current = null;
    }
  }, [active, joined, cleanupMediaAndPeers]);

  useEffect(() => {
    return () => {
      cleanupMediaAndPeers();
    };
  }, [cleanupMediaAndPeers]);

  // Sync local mic track + per-peer WebRTC senders + receiver <audio> mute state
  useEffect(() => {
    const stream = localStreamRef.current;
    const micTrack = stream?.getAudioTracks()[0] ?? null;
    if (micTrack) {
      micTrack.enabled = joined && !effectiveMuted;
    }

    for (const [peerName, pc] of peersMapRef.current.entries()) {
      const peerPlayer = findPlayerByName(gameState, peerName);
      const allowSend =
        joined && !effectiveMuted && canSendToPeer(myPlayer, peerPlayer, gameState);
      for (const sender of pc.getSenders()) {
        if (sender.track?.kind === 'audio' || sender.track === null) {
          sender.replaceTrack(allowSend && micTrack ? micTrack : null).catch(() => {});
        }
      }

      const audioEl = audioElsRef.current.get(peerName);
      if (audioEl) {
        const allowHear = joined && !deafened && canHearPeer(myPlayer, peerPlayer, gameState);
        const peerVol = peerVolumes[peerName] ?? 100;
        const effectiveVol = deafened ? 0 : (volume / 100) * (peerVol / 100);
        audioEl.volume = Math.max(0, Math.min(1, effectiveVol));
        audioEl.muted = !allowHear || effectiveVol === 0;
      }
    }
  }, [joined, effectiveMuted, gameState, myPlayer, incomingPeers, volume, deafened, peerVolumes]);

  // Sync voice mute/speaking status to server
  useEffect(() => {
    if (!joined || !active) return;
    const nextSpeaking = effectiveMuted ? false : speaking;
    const last = lastSentStateRef.current;
    if (!last || last.muted !== effectiveMuted || last.speaking !== nextSpeaking) {
      lastSentStateRef.current = { muted: effectiveMuted, speaking: nextSpeaking };
      sendWs({
        type: 'voice:state',
        muted: effectiveMuted,
        speaking: nextSpeaking,
      });
    }
  }, [joined, active, effectiveMuted, speaking, sendWs]);

  const createPeerConnection = useCallback(
    (peerName: string): RTCPeerConnection => {
      const existing = peersMapRef.current.get(peerName);
      if (existing) return existing;

      const pc = new RTCPeerConnection(RTC_CONFIG);
      peersMapRef.current.set(peerName, pc);

      const stream = localStreamRef.current;
      const micTrack = stream?.getAudioTracks()[0] ?? null;
      if (stream && micTrack) {
        const sender = pc.addTrack(micTrack, stream);
        const peerPlayer = findPlayerByName(gameState, peerName);
        const allowSend = !effectiveMuted && canSendToPeer(myPlayer, peerPlayer, gameState);
        if (!allowSend) {
          sender.replaceTrack(null).catch(() => {});
        }
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendWs({
            type: 'voice:signal',
            target: peerName,
            signal: { kind: 'ice', candidate: event.candidate.toJSON() },
          });
        }
      };

      pc.ontrack = (event) => {
        let audioEl = audioElsRef.current.get(peerName);
        if (!audioEl) {
          audioEl = new Audio();
          audioEl.autoplay = true;
          audioElsRef.current.set(peerName, audioEl);
        }
        const remoteStream = event.streams[0] ?? new MediaStream([event.track]);
        audioEl.srcObject = remoteStream;
        const peerPlayer = findPlayerByName(gameState, peerName);
        const peerVol = peerVolumesRef.current[peerName] ?? 100;
        const effectiveVol = deafenedRef.current ? 0 : (volumeRef.current / 100) * (peerVol / 100);
        audioEl.volume = Math.max(0, Math.min(1, effectiveVol));
        audioEl.muted =
          deafenedRef.current || effectiveVol === 0 || !canHearPeer(myPlayer, peerPlayer, gameState);
        audioEl.play().catch(() => {});
      };

      return pc;
    },
    [effectiveMuted, gameState, myPlayer, sendWs]
  );

  // Manage WebRTC mesh connections when incomingPeers updates
  useEffect(() => {
    if (!joined || !active) return;

    const remoteNames = new Set(
      incomingPeers.map((p) => p.playerName).filter((n) => n !== myName)
    );

    // Close connections for peers who left voice
    for (const [peerName, pc] of peersMapRef.current.entries()) {
      if (!remoteNames.has(peerName)) {
        pc.onicecandidate = null;
        pc.ontrack = null;
        pc.close();
        peersMapRef.current.delete(peerName);
        pendingIceRef.current.delete(peerName);
        const audio = audioElsRef.current.get(peerName);
        if (audio) {
          audio.pause();
          audio.srcObject = null;
          audioElsRef.current.delete(peerName);
        }
      }
    }

    // Create connections and send initial offers (lexicographically smaller name initiates)
    for (const peerName of remoteNames) {
      if (!peersMapRef.current.has(peerName)) {
        const pc = createPeerConnection(peerName);
        if (myName.localeCompare(peerName) < 0) {
          pc.createOffer()
            .then((offer) => pc.setLocalDescription(offer))
            .then(() => {
              if (pc.localDescription) {
                sendWs({
                  type: 'voice:signal',
                  target: peerName,
                  signal: { kind: 'offer', sdp: pc.localDescription.toJSON() },
                });
              }
            })
            .catch(() => {});
        }
      }
    }
  }, [joined, active, incomingPeers, myName, createPeerConnection, sendWs]);

  // Process incoming WebRTC signaling queue
  useEffect(() => {
    if (!joined || signalQueue.length === 0) {
      if (signalQueue.length > 0) onConsumeSignals();
      return;
    }

    const items = [...signalQueue];
    onConsumeSignals();

    (async () => {
      for (const { from, signal } of items) {
        if (from === myName) continue;
        const pc = createPeerConnection(from);
        try {
          if (signal.kind === 'offer') {
            await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
            const queued = pendingIceRef.current.get(from) ?? [];
            pendingIceRef.current.delete(from);
            for (const cand of queued) {
              await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            }
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            if (pc.localDescription) {
              sendWs({
                type: 'voice:signal',
                target: from,
                signal: { kind: 'answer', sdp: pc.localDescription.toJSON() },
              });
            }
          } else if (signal.kind === 'answer') {
            if (pc.signalingState === 'have-local-offer') {
              await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
              const queued = pendingIceRef.current.get(from) ?? [];
              pendingIceRef.current.delete(from);
              for (const cand of queued) {
                await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
              }
            }
          } else if (signal.kind === 'ice') {
            if (pc.remoteDescription) {
              await pc.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch(() => {});
            } else {
              const list = pendingIceRef.current.get(from) ?? [];
              list.push(signal.candidate);
              pendingIceRef.current.set(from, list);
            }
          }
        } catch {
          // Ignore transient signaling race
        }
      }
    })();
  }, [joined, signalQueue, myName, createPeerConnection, sendWs, onConsumeSignals]);

  const joinVoice = useCallback(async () => {
    if (!active || joined || connecting) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('お使いのブラウザはボイスチャットに対応していません。');
      return;
    }

    setConnecting(true);
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      localStreamRef.current = stream;

      const startMuted = lockedByNight || Boolean(myPlayer && !myPlayer.alive);
      setUserMuted(startMuted);
      const track = stream.getAudioTracks()[0];
      if (track) {
        track.enabled = !startMuted;
      }

      // Set up real microphone level monitoring
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        meterTimerRef.current = window.setInterval(() => {
          const t = localStreamRef.current?.getAudioTracks()[0];
          if (!t || !t.enabled) {
            setSpeaking(false);
            return;
          }
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) sum += data[i];
          const avg = sum / data.length;
          setSpeaking(avg > 14);
        }, 180);
      }

      setJoined(true);
      await sendWs({ type: 'voice:join' });
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError('マイクの使用が許可されませんでした。ブラウザの設定を確認してください。');
      } else if (name === 'NotFoundError') {
        setError('マイクが見つかりませんでした。');
      } else {
        setError('ボイスチャットの開始に失敗しました。');
      }
      cleanupMediaAndPeers();
    } finally {
      setConnecting(false);
    }
  }, [active, joined, connecting, lockedByNight, myPlayer, sendWs, cleanupMediaAndPeers]);

  const toggleMute = useCallback(() => {
    if (!joined || lockedByNight) return;
    setUserMuted((prev) => {
      const next = !prev;
      if (next) setSpeaking(false);
      return next;
    });
  }, [joined, lockedByNight]);

  const setVolume = useCallback((nextVolume: number) => {
    const clamped = clampVolume(nextVolume);
    setVolumeState(clamped);
    if (clamped > 0 && deafenedRef.current) {
      setDeafened(false);
    }
    try {
      window.localStorage.setItem(VOICE_VOLUME_KEY, String(clamped));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleDeafen = useCallback(() => {
    setDeafened((prev) => !prev);
  }, []);

  const setPeerVolume = useCallback((playerName: string, nextVolume: number) => {
    const clamped = clampVolume(nextVolume);
    setPeerVolumes((prev) => {
      const updated = { ...prev, [playerName]: clamped };
      try {
        window.localStorage.setItem(VOICE_PEER_VOLUMES_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }
      return updated;
    });
  }, []);

  return {
    myName,
    joined,
    connecting,
    error,
    userMuted,
    effectiveMuted,
    lockedByNight,
    speaking,
    channelMode,
    peers: incomingPeers,
    volume,
    deafened,
    peerVolumes,
    joinVoice,
    leaveVoice,
    toggleMute,
    setVolume,
    toggleDeafen,
    setPeerVolume,
  };
}
