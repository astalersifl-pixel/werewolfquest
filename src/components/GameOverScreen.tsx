import React from 'react';
import { Crown, RotateCcw, Home, Skull } from 'lucide-react';
import {
  ITEM_CATALOG,
  Player,
  ROLE_LABELS,
  TRAIT_LABELS,
  WinnerInfo,
} from '../types/game';
import { VoiceChatControls } from '../hooks/useVoiceChat';
import { VoiceChatBar } from './VoiceChatBar';
import { RoleArtwork, TraitArtwork } from './PixelArtwork';
import {
  FACTION_VICTORY_THEMES,
  VictoryCelebrationBackdrop,
} from './VictoryCelebrationBackdrop';

interface GameOverScreenProps {
  winner: WinnerInfo;
  players: Player[];
  cycle: number;
  isOnline?: boolean;
  voice?: VoiceChatControls;
  onPlayAgain: () => void;
  onReturnTitle: () => void;
}

export const GameOverScreen: React.FC<GameOverScreenProps> = ({
  winner,
  players,
  cycle,
  isOnline = false,
  voice,
  onPlayAgain,
  onReturnTitle,
}) => {
  const theme = FACTION_VICTORY_THEMES[winner.faction];

  return (
    <div className={`relative min-h-screen ${theme.pageBgClass} text-[#f5efe8] py-10 px-4 sm:px-6 lg:px-8 overflow-hidden`}>
      <VictoryCelebrationBackdrop faction={winner.faction} intense={false} />

      <div className="relative z-10 max-w-4xl mx-auto space-y-8">
        {/* Victory Banner */}
        <div
          className={`${theme.bannerBgClass} border-2 ${theme.bannerBorderClass} pixel-frame rounded-xl p-8 text-center space-y-4`}
        >
          <div className="flex items-center justify-center gap-3">
            <div className={`w-14 h-14 rounded-xl border flex items-center justify-center ${theme.badgeBoxClass}`}>
              {winner.faction === 'werewolf' || winner.faction === 'fallen_dark' ? (
                <Skull className="w-7 h-7" />
              ) : (
                <Crown className="w-7 h-7" />
              )}
            </div>
            {theme.useFallenTraitArt ? (
              <TraitArtwork trait="fallen_dark" sizeClass="w-16 h-16" />
            ) : (
              <RoleArtwork
                role={theme.artworkRole}
                sizeClass="w-16 h-16"
                className={theme.bannerBorderClass}
              />
            )}
          </div>
          <div className={`text-xs font-semibold font-mono-num ${theme.kickerColorClass}`}>
            {cycle}日目にて決着 · {theme.label}
          </div>
          <h1
            className={`font-display text-3xl sm:text-4xl font-bold pixel-text-shadow [text-wrap:balance] ${theme.titleColorClass}`}
          >
            {winner.title}
          </h1>
          <p className="text-sm sm:text-base text-stone-200 max-w-xl mx-auto leading-relaxed">
            {winner.subtitle}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
            <button
              type="button"
              onClick={onPlayAgain}
              className={`px-6 py-2.5 font-semibold text-sm rounded-lg inline-flex items-center gap-2 transition-colors cursor-pointer ${theme.ctaButtonClass}`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>同じ設定で再戦</span>
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="px-6 py-2.5 bg-white/10 hover:bg-white/15 text-stone-100 border border-white/15 font-medium text-sm rounded-lg inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>設定・タイトルへ戻る</span>
            </button>
          </div>
        </div>

        {isOnline && voice && <VoiceChatBar isOnline={true} voice={voice} />}

        {/* Full Role Reveal Table */}
        <div
          className={`${theme.cardBgClass} border-2 ${theme.cardBorderClass} pixel-frame rounded-xl overflow-hidden`}
        >
          <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-white">全員の役職と結末</h2>
            <span className="text-xs text-stone-300 font-mono-num">{players.length}名</span>
          </div>
          <div className="divide-y divide-white/10">
            {players.map((p) => {
              const isWinner = winner.winnerIds.includes(p.id);
              const traitText =
                p.role === 'adventurer' && p.trait ? ` · ${TRAIT_LABELS[p.trait]}` : '';
              const itemsText =
                p.inventory.length === 0
                  ? 'なし'
                  : p.inventory
                      .map((it) =>
                        it.id === 'light_bow'
                          ? `${ITEM_CATALOG[it.id].name}(残${it.uses ?? 2})`
                          : ITEM_CATALOG[it.id].name
                      )
                      .join(' / ');

              return (
                <div
                  key={p.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex items-end gap-1.5 shrink-0">
                      <RoleArtwork role={p.role} sizeClass="w-11 h-11" />
                      {p.role === 'adventurer' && p.trait && (
                        <TraitArtwork trait={p.trait} sizeClass="w-8 h-8" />
                      )}
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2.5 text-sm flex-wrap">
                        <span className="font-semibold text-white">{p.name}</span>
                        <span className="text-slate-500">·</span>
                        <span
                          className={
                            p.role === 'werewolf'
                              ? 'text-red-400 font-medium'
                              : p.role === 'vampire'
                                ? 'text-purple-300 font-medium'
                                : p.role === 'accomplice'
                                  ? 'text-orange-300 font-medium'
                                  : 'text-sky-300 font-medium'
                          }
                        >
                          {ROLE_LABELS[p.role]}
                          {traitText}
                        </span>
                        {isWinner && (
                          <>
                            <span className="text-slate-500">·</span>
                            <span className="text-amber-300 font-semibold">勝利</span>
                          </>
                        )}
                      </div>
                      <div className="text-xs text-slate-400">
                        {p.alive
                          ? '生存'
                          : `死亡（${p.deathCycle}日目 ${p.deathPhaseLabel} · ${p.deathReason ?? '討伐'}）`}
                        <span className="mx-2 text-slate-600">·</span>
                        <span>所持品: {itemsText}</span>
                      </div>
                    </div>
                  </div>
                  <div className="font-mono-num text-sm text-amber-300 shrink-0">
                    最終所持金 {p.money}ドル
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
