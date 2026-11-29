import React from 'react';
import { Eye, ShieldAlert } from 'lucide-react';
import { Player } from '../types/game';

interface PrivacyScreenProps {
  player: Player;
  cycle: number;
  phaseLabel: string;
  isGoodPersonSetup?: boolean;
  onReveal: () => void;
}

export const PrivacyScreen: React.FC<PrivacyScreenProps> = ({
  player,
  cycle,
  phaseLabel,
  isGoodPersonSetup,
  onReveal,
}) => {
  return (
    <div className="min-h-screen bg-[#1e1713] text-[#f5efe8] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#2a201a] border-2 border-amber-200/15 pixel-frame rounded-xl p-8 text-center space-y-6">
        <div className="w-14 h-14 mx-auto rounded-xl bg-amber-500/10 border border-amber-400/20 flex items-center justify-center">
          <ShieldAlert className="w-7 h-7 text-amber-300" />
        </div>

        <div className="space-y-2">
          <p className="text-xs text-slate-400 font-mono-num">
            {isGoodPersonSetup ? 'ゲーム開始前 · 特性選択' : `${cycle}日目 · ${phaseLabel}`}
          </p>
          <h2 className="font-display text-2xl font-bold text-white">
            {player.name} さんのターン
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            他のプレイヤーが画面を見ていないことを確認してから、下のボタンを押して確認・行動してください。
          </p>
        </div>

        <button
          type="button"
          onClick={onReveal}
          className="w-full py-3 px-6 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Eye className="w-4 h-4" />
          <span>画面を表示する</span>
        </button>
      </div>
    </div>
  );
};
