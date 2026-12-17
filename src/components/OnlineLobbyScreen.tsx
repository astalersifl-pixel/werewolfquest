import React, { useState } from 'react';
import { BookOpen, Copy, Check, LogOut, Play, Users } from 'lucide-react';
import {
  DEFAULT_PRICE_CONFIG,
  INFORMANT_LABELS,
  ITEM_CATALOG,
  InformantActionType,
  ItemId,
  OnlineRoomLobby,
} from '../types/game';
import { VoiceChatControls } from '../hooks/useVoiceChat';
import { VoiceChatBar } from './VoiceChatBar';

interface OnlineLobbyScreenProps {
  lobby: OnlineRoomLobby;
  errorMessage: string | null;
  voice: VoiceChatControls;
  onStartGame: () => void;
  onLeaveRoom: () => void;
  onOpenRules: () => void;
}

export const OnlineLobbyScreen: React.FC<OnlineLobbyScreenProps> = ({
  lobby,
  errorMessage,
  voice,
  onStartGame,
  onLeaveRoom,
  onOpenRules,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(lobby.roomNumber).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const missingCpuCount = Math.max(0, lobby.maxPlayers - lobby.players.length);

  return (
    <div className="min-h-screen bg-[#1e1713] text-[#f5efe8] flex items-center justify-center p-4">
      <div className="max-w-xl w-full bg-[#2a201a] border border-white/10 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <div className="text-xs text-amber-300">オンライン待機部屋</div>
            <div className="flex items-center gap-2.5 mt-0.5">
              <h2 className="font-display text-2xl font-bold text-white tracking-wider font-mono-num">
                部屋 {lobby.roomNumber}
              </h2>
              <button
                type="button"
                onClick={handleCopy}
                className="p-1.5 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer"
                aria-label="部屋番号をコピー"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenRules}
              className="px-3 py-1.5 text-xs font-medium bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-amber-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>ルール</span>
            </button>
            <button
              type="button"
              onClick={onLeaveRoom}
              className="px-3 py-1.5 text-xs font-medium bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-slate-300 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>退室</span>
            </button>
          </div>
        </div>

        <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>定員: {lobby.maxPlayers}人</span>
          <span className="text-slate-600">·</span>
          <span>
            配役: 冒険者{lobby.roles.adventurer} / 人狼{lobby.roles.werewolf} / 共犯者
            {lobby.roles.accomplice} / 吸血鬼{lobby.roles.vampire}
          </span>
          <span className="text-slate-600">·</span>
          <span>開始: {lobby.startPhase === 'DAY' ? '昼' : '夜'}</span>
          <span className="text-slate-600">·</span>
          <span>昼会議: {lobby.dayDurationSec ?? 90}秒</span>
        </div>

        {lobby.priceConfig && (() => {
          const changed: string[] = [];
          (Object.keys(DEFAULT_PRICE_CONFIG.items) as ItemId[]).forEach((id) => {
            const v = lobby.priceConfig?.items?.[id];
            if (typeof v === 'number' && v !== DEFAULT_PRICE_CONFIG.items[id]) {
              changed.push(`${ITEM_CATALOG[id].name} ${v}ドル`);
            }
          });
          (Object.keys(DEFAULT_PRICE_CONFIG.informant) as InformantActionType[]).forEach((id) => {
            const v = lobby.priceConfig?.informant?.[id];
            if (typeof v === 'number' && v !== DEFAULT_PRICE_CONFIG.informant[id]) {
              changed.push(`${INFORMANT_LABELS[id]} ${v}ドル`);
            }
          });
          if (changed.length === 0) return null;
          return (
            <div className="px-3 py-2 rounded-lg bg-[#19130f] border border-amber-400/25 text-xs text-amber-200 font-mono-num">
              値段変更：{changed.join(' / ')}
            </div>
          );
        })()}

        {errorMessage && (
          <div className="p-3 rounded-lg bg-red-950/40 border border-red-500/30 text-xs text-red-200">
            {errorMessage}
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-amber-300" />
              入室中 ({lobby.players.length}/{lobby.maxPlayers})
            </span>
            <span>名前: {lobby.myName}</span>
          </div>

          <div className="divide-y divide-white/10 bg-[#19130f] border border-white/10 rounded-lg overflow-hidden">
            {lobby.players.map((p) => (
              <div
                key={p.name}
                className="px-4 py-2.5 flex items-center justify-between text-sm"
              >
                <div className="flex items-center gap-2">
                  <span className="font-medium text-white">{p.name}</span>
                  {p.isHost && <span className="text-xs text-amber-300">· ホスト</span>}
                  {p.name === lobby.myName && (
                    <span className="text-xs text-sky-300">（あなた）</span>
                  )}
                </div>
                <span className={`text-xs ${p.connected ? 'text-emerald-300' : 'text-slate-500'}`}>
                  {p.connected ? '接続中' : '離席中'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <VoiceChatBar isOnline={true} voice={voice} />

        <div className="text-xs text-slate-400 leading-relaxed">
          部屋から出ても、部屋番号「{lobby.roomNumber}」とプレイヤー名・3桁パスワードでいつでも再入室できます。
        </div>

        {lobby.isHost ? (
          <button
            type="button"
            onClick={onStartGame}
            className="w-full py-3 px-6 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>
              {missingCpuCount > 0
                ? `残り${missingCpuCount}人をCPUにして開始`
                : '全員揃ったのでゲーム開始'}
            </span>
          </button>
        ) : (
          <div className="py-3 text-center text-xs text-slate-300 bg-[#19130f] border border-white/10 rounded-lg">
            ホスト（{lobby.hostName}）が開始するまでお待ちください。
          </div>
        )}
      </div>
    </div>
  );
};
