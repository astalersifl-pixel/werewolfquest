import React, { useState } from 'react';
import {
  Headphones,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Skull,
  Moon,
  Sun,
  SlidersHorizontal,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { VoiceChatControls } from '../hooks/useVoiceChat';

interface VoiceChatBarProps {
  isOnline: boolean;
  voice: VoiceChatControls;
}

export const VoiceChatBar: React.FC<VoiceChatBarProps> = ({ isOnline, voice }) => {
  const [showPeerMixer, setShowPeerMixer] = useState(false);

  if (!isOnline) {
    return (
      <div className="px-3.5 py-2 rounded-xl bg-[#2a201a] border border-amber-200/15 flex items-center justify-between gap-3 text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <Headphones className="w-3.5 h-3.5 text-slate-500" />
          <span>ボイスチャット（オンライン部屋専用）</span>
        </span>
        <span className="text-[11px] text-slate-500 truncate">
          夜間・死亡時自動ミュート / 死亡者のみ全員聴取・死亡者同士会話
        </span>
      </div>
    );
  }

  const channelMeta = (() => {
    switch (voice.channelMode) {
      case 'NIGHT_MUTED':
        return {
          icon: <Moon className="w-3.5 h-3.5 text-sky-300 shrink-0" />,
          label: '夜間ミュート中',
          detail: '夜は自動で音声オフ（発言・聴取停止）',
          toneClass: 'text-sky-300',
        };
      case 'DEAD_CHAMBER':
        return {
          icon: <Skull className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />,
          label: '霊界ボイス（死亡者専用）',
          detail: '全員の声が聞こえます · 会話は死亡者同士のみ',
          toneClass: 'text-fuchsia-300',
        };
      case 'DAY_ALIVE':
        return {
          icon: <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" />,
          label: '昼の会議ボイス',
          detail: '生存者同士で会話（死亡者にも届きます）',
          toneClass: 'text-amber-200',
        };
      case 'POST_GAME':
        return {
          icon: <Radio className="w-3.5 h-3.5 text-emerald-300 shrink-0" />,
          label: '感想戦ボイス',
          detail: '全員で通話可能',
          toneClass: 'text-emerald-300',
        };
      case 'LOBBY':
      default:
        return {
          icon: <Headphones className="w-3.5 h-3.5 text-amber-300 shrink-0" />,
          label: 'ロビー通話',
          detail: '参加中の全員と通話できます',
          toneClass: 'text-amber-200',
        };
    }
  })();

  const effectiveDisplayVolume = voice.deafened ? 0 : voice.volume;
  const remotePeers = voice.peers.filter((p) => p.playerName !== voice.myName);
  const VolumeIcon =
    effectiveDisplayVolume === 0
      ? VolumeX
      : effectiveDisplayVolume < 50
        ? Volume1
        : Volume2;

  return (
    <div className="bg-[#2a201a] border border-amber-200/15 rounded-xl px-3.5 py-2.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex items-center gap-2 text-xs">
          {channelMeta.icon}
          <span className={`font-semibold whitespace-nowrap ${channelMeta.toneClass}`}>
            {channelMeta.label}
          </span>
          <span className="text-slate-600 hidden sm:inline">·</span>
          <span className="text-slate-400 truncate hidden sm:inline">{channelMeta.detail}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!voice.joined ? (
            <button
              type="button"
              disabled={voice.connecting}
              onClick={() => void voice.joinVoice()}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>{voice.connecting ? '接続中...' : 'ボイス参加'}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={voice.lockedByNight}
                onClick={voice.toggleMute}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
                  voice.lockedByNight
                    ? 'bg-slate-800/80 border-white/10 text-slate-500 cursor-not-allowed'
                    : voice.effectiveMuted
                      ? 'bg-red-950/50 hover:bg-red-900/60 border-red-400/40 text-red-200 cursor-pointer'
                      : 'bg-emerald-950/50 hover:bg-emerald-900/60 border-emerald-400/40 text-emerald-200 cursor-pointer'
                }`}
              >
                {voice.effectiveMuted ? (
                  <MicOff className="w-3.5 h-3.5" />
                ) : (
                  <Mic className="w-3.5 h-3.5" />
                )}
                <span>
                  {voice.lockedByNight
                    ? '夜間ミュート'
                    : voice.effectiveMuted
                      ? voice.channelMode === 'DEAD_CHAMBER'
                        ? '死亡時ミュート（霊界ON）'
                        : 'ミュート解除'
                      : voice.channelMode === 'DEAD_CHAMBER'
                        ? '霊界通話中'
                        : '通話中'}
                </span>
              </button>

              <button
                type="button"
                onClick={voice.leaveVoice}
                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-xs inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                aria-label="ボイスチャット退出"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                <span>退出</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="sm:hidden text-[11px] text-slate-400">{channelMeta.detail}</div>

      {/* Always-available Voice Volume Control (independent of join/night/death state) */}
      <div className="pt-1.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <button
            type="button"
            onClick={voice.toggleDeafen}
            className={`p-1 rounded-md border transition-colors cursor-pointer shrink-0 ${
              voice.deafened || voice.volume === 0
                ? 'bg-red-950/40 border-red-400/35 text-red-300 hover:bg-red-900/50'
                : 'bg-[#19130f] border-white/10 text-amber-200 hover:bg-white/10'
            }`}
            aria-label={voice.deafened ? '通話音声をオンにする' : '通話音声を消音する'}
            title={voice.deafened ? '通話音声をオンにする' : '通話音声を消音する'}
          >
            <VolumeIcon className="w-3.5 h-3.5" />
          </button>
          <span className="text-slate-400 whitespace-nowrap shrink-0">通話音量</span>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={effectiveDisplayVolume}
            onChange={(e) => voice.setVolume(Number(e.target.value))}
            aria-label="ボイスチャット音量"
            className="flex-1 h-1.5 accent-amber-400 cursor-pointer min-w-[80px]"
          />
          <span className="font-mono-num text-amber-200 w-10 text-right shrink-0">
            {effectiveDisplayVolume}%
          </span>
        </div>

        {remotePeers.length > 0 && (
          <button
            type="button"
            onClick={() => setShowPeerMixer((prev) => !prev)}
            className={`px-2 py-1 rounded-md border text-[11px] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              showPeerMixer
                ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                : 'bg-[#19130f] border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>個別音量</span>
          </button>
        )}
      </div>

      {showPeerMixer && remotePeers.length > 0 && (
        <div className="p-2.5 rounded-lg bg-[#19130f] border border-white/10 space-y-2">
          {remotePeers.map((peer) => {
            const pVol = voice.peerVolumes[peer.playerName] ?? 100;
            return (
              <div
                key={peer.playerName}
                className="flex items-center gap-2 text-xs"
              >
                {peer.muted ? (
                  <MicOff className="w-3 h-3 text-slate-500 shrink-0" />
                ) : (
                  <Mic
                    className={`w-3 h-3 shrink-0 ${
                      peer.speaking ? 'text-emerald-300' : 'text-slate-400'
                    }`}
                  />
                )}
                <span className="text-slate-200 truncate w-20 sm:w-24 shrink-0">
                  {peer.playerName}
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={pVol}
                  onChange={(e) => voice.setPeerVolume(peer.playerName, Number(e.target.value))}
                  aria-label={`${peer.playerName} の通話音量`}
                  className="flex-1 h-1.5 accent-amber-400 cursor-pointer"
                />
                <span className="font-mono-num text-amber-200 w-10 text-right shrink-0">
                  {pVol}%
                </span>
              </div>
            );
          })}
        </div>
      )}

      {voice.error && (
        <div className="text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg px-2.5 py-1.5">
          {voice.error}
        </div>
      )}

      {voice.peers.length > 0 && (
        <div className="pt-1.5 border-t border-white/10 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="text-slate-400">通話参加 ({voice.peers.length}):</span>
          {voice.peers.map((peer) => (
            <span
              key={peer.playerName}
              className={`inline-flex items-center gap-1 ${
                peer.speaking && !peer.muted
                  ? 'text-emerald-300 font-semibold'
                  : peer.muted
                    ? 'text-slate-500'
                    : 'text-slate-300'
              }`}
            >
              {peer.muted ? (
                <MicOff className="w-3 h-3 text-slate-500" />
              ) : (
                <Mic
                  className={`w-3 h-3 ${
                    peer.speaking ? 'text-emerald-300' : 'text-slate-400'
                  }`}
                />
              )}
              <span>{peer.playerName}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
