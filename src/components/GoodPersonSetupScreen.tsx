import React, { useState } from 'react';
import { Coins, HandHeart } from 'lucide-react';
import { Player } from '../types/game';
import { ConfirmModal } from './ConfirmModal';

interface GoodPersonSetupScreenProps {
  giver: Player;
  players: Player[];
  onConfirmGift: (giverId: string, targetId: string) => void;
}

export const GoodPersonSetupScreen: React.FC<GoodPersonSetupScreenProps> = ({
  giver,
  players,
  onConfirmGift,
}) => {
  const candidates = players.filter((p) => p.id !== giver.id);
  const [selectedId, setSelectedId] = useState<string>(candidates[0]?.id ?? '');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const selectedPlayer = candidates.find((p) => p.id === selectedId);

  return (
    <div className="min-h-screen bg-[#1e1713] text-[#f5efe8] flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-[#2a201a] border-2 border-amber-200/15 pixel-frame rounded-xl p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg bg-amber-500/15 border border-amber-400/20 flex items-center justify-center shrink-0">
            <HandHeart className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <div className="text-xs text-amber-300">冒険者特性 · お人よし (10%)</div>
            <h2 className="font-display text-xl font-bold text-white">
              {giver.name} さん：1ドルを渡す相手を選択
            </h2>
          </div>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed">
          あなたの特性は「お人よし」です。ゲーム開始時に自分以外の誰か1人に 1ドル を渡します（渡した相手は秘密にされます）。
        </p>

        <div className="grid grid-cols-2 gap-2.5">
          {candidates.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedId(p.id)}
              className={`px-4 py-3 rounded-lg border text-left text-sm font-medium transition-colors cursor-pointer ${
                selectedId === p.id
                  ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                  : 'bg-[#19130f] border-amber-200/15 text-stone-200 hover:border-amber-200/30'
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={!selectedId}
          onClick={() => setConfirmOpen(true)}
          className="w-full py-3 px-6 bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 text-slate-950 font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Coins className="w-4 h-4" />
          <span>1ドルを渡してゲームを始める</span>
        </button>
      </div>

      <ConfirmModal
        open={confirmOpen}
        title="贈与先の確認"
        description={`${selectedPlayer?.name ?? '選択したプレイヤー'} さんに 1ドル を渡します。よろしいですか？`}
        confirmLabel="渡して決定"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          if (selectedId) {
            onConfirmGift(giver.id, selectedId);
          }
        }}
      />
    </div>
  );
};
