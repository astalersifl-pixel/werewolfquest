import React, { useEffect, useRef } from 'react';
import { MessageSquare, Mic, MicOff, Send, Shield, Users, X } from 'lucide-react';
import {
  GameState,
  Player,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  Role,
  StartingTrait,
  TRAIT_LABELS,
  VoicePeerInfo,
} from '../types/game';
import { RoleArtwork } from './PixelArtwork';

export const ROSTER_ROLE_OPTIONS = [
  '役職: ?',
  '冒険者',
  '人狼',
  '共犯者',
  '吸血鬼',
  '一般冒険者',
  '悪魔憑き',
  'お人よし',
  '道化師（てるてる）',
  '中毒者',
  '老人',
];

export const ROSTER_ITEM_OPTIONS = [
  '所持品: ?',
  'なし',
  '手斧',
  '光の弓矢',
  '煙玉',
  '超回復薬',
  '聖なる十字架',
  '複数所持',
];

interface RosterModalProps {
  open: boolean;
  onClose: () => void;
  state: GameState;
  activePlayer: Player;
  perspectivePlayer: Player;
  livingCount: number;
  voicePeers: VoicePeerInfo[];
  rosterNotes: Record<string, { role: string; item: string }>;
  onUpdateNote: (playerId: string, field: 'role' | 'item', value: string) => void;
}

export const RosterModal: React.FC<RosterModalProps> = ({
  open,
  onClose,
  state,
  activePlayer,
  perspectivePlayer,
  livingCount,
  voicePeers,
  rosterNotes,
  onUpdateNote,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="roster-modal-title"
    >
      <div
        className="w-full max-w-lg max-h-[85vh] bg-[#2a201a] border border-white/15 rounded-xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="w-4 h-4 text-amber-300 shrink-0" />
            <h2 id="roster-modal-title" className="font-display text-base font-bold text-white truncate">
              参加者一覧（メモ可）
            </h2>
            <span className="text-slate-600">·</span>
            <span className="text-xs font-mono-num text-slate-300 whitespace-nowrap">
              生存 {livingCount}/{state.players.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 min-w-10 px-2.5 inline-flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
            aria-label="参加者一覧を閉じる"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto divide-y divide-white/10">
          {state.players.map((p) => {
            const isCurrent = p.id === activePlayer.id;
            const isSelf = p.id === perspectivePlayer.id;
            const isFellowWolf =
              perspectivePlayer.role === 'werewolf' &&
              p.id !== perspectivePlayer.id &&
              (state.settings.mode === 'online'
                ? state.knownWerewolfIds?.includes(p.id)
                : p.role === 'werewolf');
            const note = rosterNotes[p.id] ?? { role: '役職: ?', item: '所持品: ?' };
            const voicePeer =
              state.settings.mode === 'online'
                ? voicePeers.find((vp) => vp.playerName === p.name)
                : undefined;

            return (
              <div
                key={p.id}
                className={`px-4 py-2.5 flex items-center justify-between gap-2 text-xs ${
                  !p.alive
                    ? 'bg-black/25'
                    : isCurrent
                      ? 'bg-amber-500/10'
                      : ''
                }`}
              >
                <div
                  className={`min-w-0 flex items-center gap-1.5 flex-wrap ${
                    !p.alive ? 'opacity-60' : ''
                  }`}
                >
                  <span
                    className={`font-medium truncate ${
                      p.alive ? 'text-slate-100' : 'line-through text-slate-400'
                    }`}
                  >
                    {p.name}
                  </span>
                  <span className={p.alive ? 'text-emerald-400' : 'text-red-400'}>
                    {p.alive ? '生存' : '死亡'}
                  </span>
                  {voicePeer &&
                    (voicePeer.muted ? (
                      <MicOff
                        className="w-3.5 h-3.5 text-slate-500 shrink-0"
                        aria-label="ボイスミュート中"
                      />
                    ) : (
                      <Mic
                        className={`w-3.5 h-3.5 shrink-0 ${
                          voicePeer.speaking ? 'text-emerald-300' : 'text-slate-400'
                        }`}
                        aria-label="ボイス通話中"
                      />
                    ))}
                  {isSelf && <span className="text-amber-300">（自分）</span>}
                  {isFellowWolf && <span className="text-red-400">· 人狼</span>}
                  {state.settings.mode === 'online' && p.isHuman && p.connected === false && (
                    <span className="text-slate-500">· 離席</span>
                  )}
                  {p.alive &&
                    (state.readyPlayerIds.includes(p.id) ? (
                      <span className="text-emerald-300">· 選択済</span>
                    ) : state.settings.mode === 'pass_and_play' && isCurrent ? (
                      <span className="text-amber-300">· 入力中</span>
                    ) : (
                      <span className="text-amber-300">· 選択中</span>
                    ))}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <select
                    value={note.role}
                    onChange={(e) => onUpdateNote(p.id, 'role', e.target.value)}
                    aria-label={`${p.name}の役職メモ`}
                    className="px-2 py-1.5 text-xs bg-[#19130f] border border-white/15 rounded text-slate-200 focus:outline-none focus:border-amber-400 cursor-pointer"
                  >
                    {ROSTER_ROLE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                  <select
                    value={note.item}
                    onChange={(e) => onUpdateNote(p.id, 'item', e.target.value)}
                    aria-label={`${p.name}の所持品メモ`}
                    className="px-2 py-1.5 text-xs bg-[#19130f] border border-white/15 rounded text-slate-200 focus:outline-none focus:border-amber-400 cursor-pointer"
                  >
                    {ROSTER_ITEM_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface LogModalProps {
  open: boolean;
  onClose: () => void;
  state: GameState;
  canSendDayChat: boolean;
  livingOthers: Player[];
  quickTargetId: string;
  onChangeQuickTarget: (id: string) => void;
  chatText: string;
  onChangeChatText: (text: string) => void;
  onSendChatSubmit: (e: React.FormEvent) => void;
  onQuickStatement: (template: string) => void;
}

export const LogModal: React.FC<LogModalProps> = ({
  open,
  onClose,
  state,
  canSendDayChat,
  livingOthers,
  quickTargetId,
  onChangeQuickTarget,
  chatText,
  onChangeChatText,
  onSendChatSubmit,
  onQuickStatement,
}) => {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, state.logs.length]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-modal-title"
    >
      <div
        className="w-full max-w-lg max-h-[85vh] bg-[#2a201a] border border-white/15 rounded-xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <MessageSquare className="w-4 h-4 text-amber-300 shrink-0" />
            <h2 id="log-modal-title" className="font-display text-base font-bold text-white truncate">
              ログ・会議
            </h2>
            <span className="text-slate-600">·</span>
            <span className="text-xs font-mono-num text-slate-300 whitespace-nowrap">
              {state.logs.length}件
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 min-w-10 px-2.5 inline-flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
            aria-label="ログ・会議を閉じる"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 space-y-2 flex-1 min-h-[240px] overflow-y-auto text-xs">
          {state.logs.length === 0 ? (
            <p className="text-slate-500 text-center py-8">まだログはありません</p>
          ) : (
            state.logs.map((entry) => (
              <div
                key={entry.id}
                className={`px-3 py-2 rounded-lg border leading-snug ${
                  entry.kind === 'combat'
                    ? 'bg-red-950/30 border-red-500/25 text-red-200'
                    : entry.kind === 'chat'
                      ? 'bg-amber-950/20 border-amber-500/20 text-slate-100'
                      : 'bg-[#19130f] border-white/10 text-slate-300'
                }`}
              >
                <span className="text-[11px] text-slate-400 font-mono-num mr-1.5">
                  [{entry.cycle}日 {entry.phaseLabel}
                  {entry.speakerName ? ` · ${entry.speakerName}` : ''}]
                </span>
                <span>{entry.text}</span>
              </div>
            ))
          )}
          <div ref={endRef} />
        </div>

        {canSendDayChat && (
          <div className="p-3 border-t border-white/10 bg-[#19130f] space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs flex-wrap">
              <span className="text-slate-300">会議発言</span>
              <div className="flex items-center gap-1.5">
                <select
                  value={quickTargetId}
                  onChange={(e) => onChangeQuickTarget(e.target.value)}
                  className="text-xs bg-[#2a201a] border border-white/10 rounded px-2 py-1 text-slate-200"
                  aria-label="報告対象"
                >
                  {livingOthers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onQuickStatement('{target} は『人狼』だった！')}
                  className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-red-300 cursor-pointer whitespace-nowrap"
                >
                  人狼報告
                </button>
                <button
                  type="button"
                  onClick={() => onQuickStatement('{target} は『冒険者』だった。')}
                  className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-sky-300 cursor-pointer whitespace-nowrap"
                >
                  冒険者報告
                </button>
              </div>
            </div>
            <form onSubmit={onSendChatSubmit} className="flex gap-2">
              <input
                type="text"
                value={chatText}
                onChange={(e) => onChangeChatText(e.target.value)}
                placeholder="発言を入力..."
                maxLength={120}
                className="flex-1 min-h-10 px-3 py-1.5 text-xs bg-[#2a201a] border border-white/10 rounded-lg text-white focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="min-h-10 px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>送信</span>
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

interface RolesModalProps {
  open: boolean;
  onClose: () => void;
  state: GameState;
}

const ROLE_ORDER: Role[] = ['adventurer', 'werewolf', 'accomplice', 'vampire'];

const ROLE_COUNT_ACCENT: Record<Role, string> = {
  adventurer: 'text-amber-300',
  werewolf: 'text-red-300',
  accomplice: 'text-orange-300',
  vampire: 'text-purple-300',
};

export const RolesModal: React.FC<RolesModalProps> = ({ open, onClose, state }) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const { roles, traitConfig } = state.settings;
  const totalRoles = ROLE_ORDER.reduce((sum, r) => sum + (roles[r] ?? 0), 0);
  const enabledTraits = (Object.keys(traitConfig) as StartingTrait[]).filter(
    (k) => traitConfig[k].enabled && traitConfig[k].weight > 0
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="roles-modal-title"
    >
      <div
        className="w-full max-w-lg max-h-[85vh] bg-[#2a201a] border border-white/15 rounded-xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Shield className="w-4 h-4 text-amber-300 shrink-0" />
            <h2 id="roles-modal-title" className="font-display text-base font-bold text-white truncate">
              今回の役職構成
            </h2>
            <span className="text-slate-600">·</span>
            <span className="text-xs font-mono-num text-slate-300 whitespace-nowrap">
              計 {totalRoles}人
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 min-w-10 px-2.5 inline-flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
            aria-label="役職構成を閉じる"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 space-y-3">
          <div className="space-y-2">
            {ROLE_ORDER.map((role) => {
              const count = roles[role] ?? 0;
              return (
                <div
                  key={role}
                  className={`p-3 rounded-xl border flex items-center gap-3 ${
                    count > 0
                      ? 'bg-[#19130f] border-white/12'
                      : 'bg-[#19130f]/55 border-white/5 opacity-55'
                  }`}
                >
                  <RoleArtwork role={role} sizeClass="w-11 h-11" className="shrink-0" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-white">
                        {ROLE_LABELS[role]}
                      </span>
                      <span
                        className={`font-mono-num text-sm font-bold whitespace-nowrap ${
                          count > 0 ? ROLE_COUNT_ACCENT[role] : 'text-slate-500'
                        }`}
                      >
                        {count}人
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      {ROLE_DESCRIPTIONS[role]}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {enabledTraits.length > 0 && (
            <div className="p-3 rounded-xl bg-[#19130f] border border-white/10 space-y-2">
              <div className="text-xs font-semibold text-amber-200">
                今回の有効な冒険者特性
              </div>
              <div className="flex flex-wrap gap-1.5">
                {enabledTraits.map((traitKey) => (
                  <span
                    key={traitKey}
                    className="px-2 py-1 rounded bg-[#2a201a] border border-white/10 text-[11px] text-slate-200"
                  >
                    {TRAIT_LABELS[traitKey]}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
