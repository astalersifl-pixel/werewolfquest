import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, Crown, Moon, Skull, Sun } from 'lucide-react';
import {
  Player,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  TRAIT_DESCRIPTIONS,
  TRAIT_LABELS,
  WinnerInfo,
  getVisibleSelfTrait,
} from '../types/game';
import { RoleArtwork, TraitArtwork } from './PixelArtwork';
import {
  FACTION_VICTORY_THEMES,
  VictoryCelebrationBackdrop,
} from './VictoryCelebrationBackdrop';

export type DramaticCue =
  | {
      kind: 'ROLE_REVEAL';
      cycle: number;
      phase: 'DAY' | 'NIGHT';
      player: Player;
      fellowWolfNames: string[];
    }
  | { kind: 'DAY'; cycle: number }
  | { kind: 'NIGHT'; cycle: number }
  | {
      kind: 'DEATH';
      isSelf: boolean;
      playerName: string;
      cycle: number;
      phaseLabel: string;
      deathReason?: string;
      deathCount?: number;
    }
  | { kind: 'VICTORY'; winner: WinnerInfo }
  | null;

interface DramaticOverlayProps {
  cue: DramaticCue;
  onDismiss: () => void;
}

const DEATH_PARTICLES = [
  { left: '8%', delay: '0s', duration: '2.4s', kind: 'skull' as const },
  { left: '18%', delay: '0.35s', duration: '2.8s', kind: 'ash' as const },
  { left: '31%', delay: '0.15s', duration: '2.2s', kind: 'ash' as const },
  { left: '46%', delay: '0.5s', duration: '2.6s', kind: 'skull' as const },
  { left: '60%', delay: '0.2s', duration: '2.5s', kind: 'ash' as const },
  { left: '74%', delay: '0.45s', duration: '2.9s', kind: 'skull' as const },
  { left: '86%', delay: '0.1s', duration: '2.3s', kind: 'ash' as const },
  { left: '93%', delay: '0.6s', duration: '2.7s', kind: 'ash' as const },
];

export const DramaticOverlay: React.FC<DramaticOverlayProps> = ({ cue, onDismiss }) => {
  useEffect(() => {
    if (!cue || cue.kind === 'ROLE_REVEAL') return;
    const duration =
      cue.kind === 'VICTORY'
        ? 3000
        : cue.kind === 'DEATH'
          ? cue.isSelf
            ? 3800
            : 2100
          : 1550;
    const timer = window.setTimeout(onDismiss, duration);
    return () => window.clearTimeout(timer);
  }, [cue, onDismiss]);

  const isAddict =
    cue?.kind === 'ROLE_REVEAL' &&
    cue.player.role === 'adventurer' &&
    cue.player.trait === 'addict';

  const victoryTheme =
    cue?.kind === 'VICTORY' ? FACTION_VICTORY_THEMES[cue.winner.faction] : null;

  const isDeath = cue?.kind === 'DEATH';

  return (
    <AnimatePresence>
      {cue && (
        <motion.div
          key={
            cue.kind === 'ROLE_REVEAL'
              ? `role_reveal_${cue.player.id}_${cue.cycle}`
              : cue.kind === 'VICTORY'
                ? `victory_${cue.winner.faction}`
                : cue.kind === 'DEATH'
                  ? `death_${cue.isSelf ? 'self' : 'other'}_${cue.cycle}_${cue.phaseLabel}`
                  : `${cue.kind}_${cue.cycle}`
          }
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={cue.kind === 'ROLE_REVEAL' ? undefined : onDismiss}
          className={`fixed inset-0 z-50 flex items-center justify-center p-6 backdrop-blur-xs ${
            victoryTheme
              ? `${victoryTheme.pageBgClass}/90`
              : isDeath
                ? 'bg-[#1a080a]/90'
                : 'bg-black/80'
          } ${cue.kind === 'ROLE_REVEAL' ? '' : 'cursor-pointer'}`}
          role={cue.kind === 'ROLE_REVEAL' ? 'dialog' : 'status'}
          aria-modal={cue.kind === 'ROLE_REVEAL' ? 'true' : undefined}
          aria-live="polite"
        >
          {/* Faction Pixel-Art Victory Celebration Particles */}
          {cue.kind === 'VICTORY' && (
            <VictoryCelebrationBackdrop faction={cue.winner.faction} intense={true} />
          )}

          {/* Crimson Pixel Ash & Skull Fall on Death */}
          {cue.kind === 'DEATH' && (
            <div
              className="absolute inset-0 overflow-hidden pointer-events-none"
              aria-hidden="true"
            >
              {DEATH_PARTICLES.map((p, idx) => (
                <div
                  key={idx}
                  style={{
                    left: p.left,
                    animation: `pixel-fall ${p.duration} linear ${p.delay} infinite`,
                  }}
                  className="absolute -top-10 opacity-75"
                >
                  {p.kind === 'skull' ? (
                    <svg
                      viewBox="0 0 12 12"
                      width="20"
                      height="20"
                      className="pixel-art drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
                    >
                      <rect x="3" y="1" width="6" height="2" fill="#fecaca" />
                      <rect x="2" y="3" width="8" height="4" fill="#fca5a5" />
                      <rect x="3" y="4" width="2" height="2" fill="#450a0a" />
                      <rect x="7" y="4" width="2" height="2" fill="#450a0a" />
                      <rect x="3" y="7" width="6" height="2" fill="#ef4444" />
                      <rect x="4" y="9" width="1" height="2" fill="#fca5a5" />
                      <rect x="7" y="9" width="1" height="2" fill="#fca5a5" />
                    </svg>
                  ) : (
                    <div className="w-2.5 h-2.5 bg-red-500/80 border border-red-200/50" />
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Radial atmospheric backdrop */}
          <div
            className={`absolute inset-0 pointer-events-none ${
              cue.kind === 'ROLE_REVEAL'
                ? isAddict
                  ? 'bg-[radial-gradient(circle_at_center,rgba(192,38,211,0.28),transparent_65%)]'
                  : cue.player.role === 'werewolf'
                    ? 'bg-[radial-gradient(circle_at_center,rgba(220,38,38,0.28),transparent_65%)]'
                    : cue.player.role === 'vampire'
                      ? 'bg-[radial-gradient(circle_at_center,rgba(168,85,247,0.28),transparent_65%)]'
                      : 'bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.25),transparent_65%)]'
                : cue.kind === 'DAY'
                  ? 'bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.28),transparent_65%)]'
                  : cue.kind === 'NIGHT'
                    ? 'bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.22),transparent_65%)]'
                    : cue.kind === 'DEATH'
                      ? 'bg-[radial-gradient(circle_at_center,rgba(220,38,38,0.34),transparent_65%)]'
                      : victoryTheme?.radialGlowClass ?? ''
            }`}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 1.03, y: -8 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className={`relative z-10 max-w-lg w-full text-center space-y-4 px-6 py-7 rounded-2xl border-2 pixel-frame ${
              victoryTheme
                ? `${victoryTheme.bannerBgClass} ${victoryTheme.bannerBorderClass}`
                : isDeath
                  ? 'bg-[#281113]/95 border-red-400/65'
                  : isAddict
                    ? 'bg-[#261c17]/95 border-fuchsia-400/60'
                    : 'bg-[#261c17]/95 border-amber-200/20'
            }`}
          >
            {cue.kind === 'ROLE_REVEAL' ? (() => {
              const visibleTrait =
                cue.player.role === 'adventurer'
                  ? getVisibleSelfTrait(cue.player.trait)
                  : null;
              return (
                <>
                  <div className="text-xs font-mono-num tracking-wider text-amber-300">
                    {cue.cycle}日目 · {cue.phase === 'DAY' ? '昼の会議' : '夜のターン'} · {cue.player.name} さんの役職
                  </div>

                  <div className="flex items-end justify-center gap-3">
                    <RoleArtwork
                      role={cue.player.role}
                      sizeClass="w-24 h-24"
                      className={isAddict ? 'border-fuchsia-400/70' : 'border-amber-300/50'}
                    />
                    {visibleTrait && (
                      <TraitArtwork trait={visibleTrait} sizeClass="w-14 h-14" />
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="text-xs text-slate-400">あなたの役職</div>
                    <h2 className="font-display text-3xl sm:text-4xl font-bold text-white pixel-text-shadow [text-wrap:balance]">
                      {ROLE_LABELS[cue.player.role]}
                    </h2>
                    {visibleTrait && (
                      <div
                        className={`inline-flex items-center justify-center gap-1.5 text-sm font-semibold pt-0.5 ${
                          isAddict ? 'text-fuchsia-300' : 'text-sky-300'
                        }`}
                      >
                        {isAddict && (
                          <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                        )}
                        <span>特性：{TRAIT_LABELS[visibleTrait]}</span>
                      </div>
                    )}
                  </div>

                  <div
                    className={`p-3.5 rounded-xl border text-left text-xs space-y-1.5 leading-relaxed ${
                      isAddict
                        ? 'bg-fuchsia-950/35 border-fuchsia-400/40 text-fuchsia-100'
                        : 'bg-[#19130f] border-amber-200/15 text-stone-300'
                    }`}
                  >
                    <p>{ROLE_DESCRIPTIONS[cue.player.role]}</p>
                    {visibleTrait && (
                      <p className={isAddict ? 'text-amber-200 font-medium' : 'text-sky-200'}>
                        ・{TRAIT_DESCRIPTIONS[visibleTrait]}
                      </p>
                    )}
                    {cue.player.role === 'werewolf' && (
                      <p className="text-red-300">
                        ・仲間の人狼：
                        {cue.fellowWolfNames.length > 0
                          ? cue.fellowWolfNames.join('・')
                          : 'なし（あなたのみ）'}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={onDismiss}
                    className="w-full py-2.5 px-5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm rounded-lg transition-colors cursor-pointer"
                  >
                    確認してゲーム開始
                  </button>
                </>
              );
            })() : cue.kind === 'DEATH' ? (
              <>
                <motion.div
                  initial={{ scale: 0.65, rotate: -12 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                  className="w-16 h-16 mx-auto rounded-2xl flex items-center justify-center border bg-red-500/20 border-red-400/50 text-red-300"
                >
                  <Skull className="w-9 h-9" />
                </motion.div>

                <div className="text-xs font-mono-num tracking-widest text-red-300">
                  {cue.cycle}日目 · {cue.phaseLabel}
                </div>

                {cue.isSelf ? (
                  <>
                    <h2 className="font-display text-3xl font-bold text-red-200 pixel-text-shadow">
                      あなたは倒れた…
                    </h2>
                    <div className="p-3 rounded-xl bg-red-950/45 border border-red-400/30 text-xs text-red-100 space-y-1">
                      <p className="font-medium">
                        {cue.deathReason ? `死因：${cue.deathReason}` : `${cue.playerName} は力尽きた`}
                      </p>
                      <p className="text-stone-300">
                        観戦モード・霊界ボイスへ移行しました
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDismiss();
                      }}
                      className="w-full py-2.5 px-5 bg-red-500 hover:bg-red-400 text-white font-semibold text-sm rounded-lg transition-colors cursor-pointer"
                    >
                      確認する
                    </button>
                  </>
                ) : (
                  <>
                    <h2 className="font-display text-3xl font-bold text-red-200 pixel-text-shadow">
                      犠牲者が出た…
                    </h2>
                    <p className="text-sm text-stone-200">
                      このターンで <strong className="font-mono-num text-red-300">{cue.deathCount ?? 1}名</strong> が倒れたようだ…
                    </p>
                    <p className="text-[11px] text-slate-400 pt-1">
                      クリックでスキップ
                    </p>
                  </>
                )}
              </>
            ) : (
              <>
                {cue.kind !== 'VICTORY' && (
                  <motion.div
                    initial={{ scale: 0.7, rotate: -10 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                    className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center border ${
                      cue.kind === 'DAY'
                        ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                        : 'bg-sky-500/20 border-sky-400/40 text-sky-300'
                    }`}
                  >
                    {cue.kind === 'DAY' ? (
                      <Sun className="w-8 h-8" />
                    ) : (
                      <Moon className="w-8 h-8" />
                    )}
                  </motion.div>
                )}

                {cue.kind === 'DAY' && (
                  <>
                    <div className="text-xs font-mono-num tracking-widest text-amber-300">
                      {cue.cycle}日目 · 昼のターン
                    </div>
                    <h2 className="font-display text-3xl font-bold text-white">
                      新たな一日が始まる…
                    </h2>
                  </>
                )}

                {cue.kind === 'NIGHT' && (
                  <>
                    <div className="text-xs font-mono-num tracking-widest text-sky-300">
                      {cue.cycle}日目 · 夜のターン
                    </div>
                    <h2 className="font-display text-3xl font-bold text-white">
                      夜が訪れた…
                    </h2>
                  </>
                )}

                {cue.kind === 'VICTORY' && victoryTheme && (
                  <>
                    <motion.div
                      initial={{ scale: 0.75, y: 8 }}
                      animate={{ scale: 1, y: 0 }}
                      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                      className="flex items-center justify-center gap-3 pt-1"
                    >
                      <div
                        className={`w-14 h-14 rounded-xl border flex items-center justify-center ${victoryTheme.badgeBoxClass}`}
                      >
                        {cue.winner.faction === 'werewolf' ||
                        cue.winner.faction === 'fallen_dark' ? (
                          <Skull className="w-7 h-7" />
                        ) : (
                          <Crown className="w-7 h-7" />
                        )}
                      </div>
                      {victoryTheme.useFallenTraitArt ? (
                        <TraitArtwork trait="fallen_dark" sizeClass="w-20 h-20" />
                      ) : (
                        <RoleArtwork
                          role={victoryTheme.artworkRole}
                          sizeClass="w-20 h-20"
                          className={victoryTheme.bannerBorderClass}
                        />
                      )}
                    </motion.div>
                    <div className={`text-xs font-semibold tracking-widest ${victoryTheme.kickerColorClass}`}>
                      勝負あり · {victoryTheme.label}
                    </div>
                    <h2
                      className={`font-display text-3xl sm:text-4xl font-bold pixel-text-shadow [text-wrap:balance] ${victoryTheme.titleColorClass}`}
                    >
                      {cue.winner.title}
                    </h2>
                    <p className="text-sm text-stone-200 leading-relaxed">
                      {cue.winner.subtitle}
                    </p>
                  </>
                )}

                <p className="text-[11px] text-slate-400 pt-1">
                  クリックでスキップ
                </p>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
