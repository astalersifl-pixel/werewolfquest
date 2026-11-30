import React from 'react';
import { WinnerFaction } from '../types/game';

export interface FactionVictoryTheme {
  faction: WinnerFaction;
  label: string;
  pageBgClass: string;
  ambientGradientClass: string;
  radialGlowClass: string;
  bannerBgClass: string;
  bannerBorderClass: string;
  badgeBoxClass: string;
  titleColorClass: string;
  kickerColorClass: string;
  ctaButtonClass: string;
  cardBgClass: string;
  cardBorderClass: string;
  artworkRole: 'adventurer' | 'werewolf' | 'vampire';
  useFallenTraitArt?: boolean;
}

export const FACTION_VICTORY_THEMES: Record<WinnerFaction, FactionVictoryTheme> = {
  adventurer: {
    faction: 'adventurer',
    label: '冒険者陣営の栄光',
    pageBgClass: 'bg-[#251d13]',
    ambientGradientClass:
      'bg-[radial-gradient(ellipse_at_top,rgba(251,191,36,0.26),transparent_58%),radial-gradient(ellipse_at_bottom_right,rgba(52,211,153,0.14),transparent_55%)]',
    radialGlowClass:
      'bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.34),rgba(217,119,6,0.12)_48%,transparent_72%)]',
    bannerBgClass: 'bg-gradient-to-b from-[#352817]/95 via-[#2c2115]/95 to-[#241b12]/95',
    bannerBorderClass: 'border-amber-300/50',
    badgeBoxClass: 'bg-amber-400/20 border-amber-300/50 text-amber-200',
    titleColorClass: 'text-amber-200',
    kickerColorClass: 'text-amber-300',
    ctaButtonClass: 'bg-amber-400 hover:bg-amber-300 text-stone-950',
    cardBgClass: 'bg-[#2c2217]/95',
    cardBorderClass: 'border-amber-300/25',
    artworkRole: 'adventurer',
  },
  werewolf: {
    faction: 'werewolf',
    label: '人狼陣営の覇道',
    pageBgClass: 'bg-[#261414]',
    ambientGradientClass:
      'bg-[radial-gradient(ellipse_at_top,rgba(239,68,68,0.28),transparent_56%),radial-gradient(ellipse_at_bottom_left,rgba(249,115,22,0.16),transparent_55%)]',
    radialGlowClass:
      'bg-[radial-gradient(circle_at_center,rgba(239,68,68,0.36),rgba(185,28,28,0.14)_48%,transparent_72%)]',
    bannerBgClass: 'bg-gradient-to-b from-[#361918]/95 via-[#2c1515]/95 to-[#221212]/95',
    bannerBorderClass: 'border-red-400/55',
    badgeBoxClass: 'bg-red-500/20 border-red-400/50 text-red-200',
    titleColorClass: 'text-red-200',
    kickerColorClass: 'text-orange-300',
    ctaButtonClass: 'bg-red-500 hover:bg-red-400 text-white',
    cardBgClass: 'bg-[#2a1716]/95',
    cardBorderClass: 'border-red-400/25',
    artworkRole: 'werewolf',
  },
  vampire: {
    faction: 'vampire',
    label: '吸血鬼の永夜',
    pageBgClass: 'bg-[#221424]',
    ambientGradientClass:
      'bg-[radial-gradient(ellipse_at_top,rgba(192,132,252,0.26),transparent_56%),radial-gradient(ellipse_at_bottom_right,rgba(244,63,94,0.16),transparent_55%)]',
    radialGlowClass:
      'bg-[radial-gradient(circle_at_center,rgba(168,85,247,0.34),rgba(190,24,93,0.14)_48%,transparent_72%)]',
    bannerBgClass: 'bg-gradient-to-b from-[#331a34]/95 via-[#281529]/95 to-[#201122]/95',
    bannerBorderClass: 'border-purple-300/50',
    badgeBoxClass: 'bg-purple-500/20 border-purple-300/50 text-purple-200',
    titleColorClass: 'text-purple-200',
    kickerColorClass: 'text-rose-300',
    ctaButtonClass: 'bg-purple-400 hover:bg-purple-300 text-stone-950',
    cardBgClass: 'bg-[#281629]/95',
    cardBorderClass: 'border-purple-300/25',
    artworkRole: 'vampire',
  },
  fallen_dark: {
    faction: 'fallen_dark',
    label: '道化師（てるてる）の単独勝利',
    pageBgClass: 'bg-[#24131f]',
    ambientGradientClass:
      'bg-[radial-gradient(ellipse_at_top,rgba(232,121,249,0.25),transparent_56%),radial-gradient(ellipse_at_bottom,rgba(225,29,72,0.16),transparent_55%)]',
    radialGlowClass:
      'bg-[radial-gradient(circle_at_center,rgba(217,70,239,0.34),rgba(159,18,57,0.14)_48%,transparent_72%)]',
    bannerBgClass: 'bg-gradient-to-b from-[#36172d]/95 via-[#291423]/95 to-[#20101b]/95',
    bannerBorderClass: 'border-fuchsia-400/55',
    badgeBoxClass: 'bg-fuchsia-500/20 border-fuchsia-400/50 text-fuchsia-200',
    titleColorClass: 'text-fuchsia-200',
    kickerColorClass: 'text-fuchsia-300',
    ctaButtonClass: 'bg-fuchsia-400 hover:bg-fuchsia-300 text-stone-950',
    cardBgClass: 'bg-[#291523]/95',
    cardBorderClass: 'border-fuchsia-400/25',
    artworkRole: 'adventurer',
    useFallenTraitArt: true,
  },
};

const PixelStarSprite: React.FC<{ color: string; core: string }> = ({ color, core }) => (
  <svg viewBox="0 0 8 8" className="w-full h-full pixel-art" shapeRendering="crispEdges" aria-hidden="true">
    <rect x="3" y="0" width="2" height="8" fill={color} />
    <rect x="0" y="3" width="8" height="2" fill={color} />
    <rect x="2" y="2" width="4" height="4" fill={color} />
    <rect x="3" y="3" width="2" height="2" fill={core} />
  </svg>
);

const PixelCoinSprite: React.FC = () => (
  <svg viewBox="0 0 8 8" className="w-full h-full pixel-art" shapeRendering="crispEdges" aria-hidden="true">
    <rect x="2" y="1" width="4" height="6" fill="#d97706" />
    <rect x="1" y="2" width="6" height="4" fill="#f59e0b" />
    <rect x="2" y="2" width="4" height="4" fill="#fbbf24" />
    <rect x="3" y="2" width="2" height="4" fill="#fef08a" />
  </svg>
);

const PixelConfettiSprite: React.FC<{ color: string; accent: string }> = ({ color, accent }) => (
  <svg viewBox="0 0 8 8" className="w-full h-full pixel-art" shapeRendering="crispEdges" aria-hidden="true">
    <rect x="1" y="2" width="5" height="4" fill={color} />
    <rect x="2" y="3" width="3" height="2" fill={accent} />
  </svg>
);

const PixelEmberSprite: React.FC<{ color: string; core: string }> = ({ color, core }) => (
  <svg viewBox="0 0 8 8" className="w-full h-full pixel-art" shapeRendering="crispEdges" aria-hidden="true">
    <rect x="3" y="1" width="2" height="2" fill={core} />
    <rect x="2" y="3" width="4" height="3" fill={color} />
    <rect x="3" y="4" width="2" height="2" fill="#fef08a" />
    <rect x="3" y="6" width="2" height="1" fill="#991b1b" />
  </svg>
);

const PixelClawSparkSprite: React.FC = () => (
  <svg viewBox="0 0 10 10" className="w-full h-full pixel-art" shapeRendering="crispEdges" aria-hidden="true">
    <rect x="1" y="7" width="2" height="2" fill="#fca5a5" />
    <rect x="3" y="5" width="2" height="2" fill="#ef4444" />
    <rect x="5" y="3" width="2" height="2" fill="#ef4444" />
    <rect x="7" y="1" width="2" height="2" fill="#b91c1c" />
  </svg>
);

const PixelBloodMoonOrbSprite: React.FC = () => (
  <svg viewBox="0 0 8 8" className="w-full h-full pixel-art" shapeRendering="crispEdges" aria-hidden="true">
    <rect x="2" y="1" width="4" height="6" fill="#dc2626" />
    <rect x="1" y="2" width="6" height="4" fill="#ef4444" />
    <rect x="2" y="2" width="2" height="2" fill="#fca5a5" />
  </svg>
);

const PixelBatSprite: React.FC = () => (
  <svg viewBox="0 0 16 10" className="w-full h-full pixel-art" shapeRendering="crispEdges" aria-hidden="true">
    <rect x="0" y="2" width="3" height="2" fill="#581c87" />
    <rect x="2" y="3" width="3" height="3" fill="#7e22ce" />
    <rect x="13" y="2" width="3" height="2" fill="#581c87" />
    <rect x="11" y="3" width="3" height="3" fill="#7e22ce" />
    <rect x="5" y="2" width="1" height="2" fill="#a855f7" />
    <rect x="10" y="2" width="1" height="2" fill="#a855f7" />
    <rect x="6" y="3" width="4" height="4" fill="#3b0764" />
    <rect x="7" y="4" width="1" height="1" fill="#fb7185" />
    <rect x="9" y="4" width="1" height="1" fill="#fb7185" />
    <rect x="7" y="7" width="2" height="1" fill="#581c87" />
  </svg>
);

const PixelRosePetalSprite: React.FC<{ color: string; highlight: string }> = ({ color, highlight }) => (
  <svg viewBox="0 0 8 8" className="w-full h-full pixel-art" shapeRendering="crispEdges" aria-hidden="true">
    <rect x="2" y="1" width="4" height="5" fill={color} />
    <rect x="1" y="3" width="4" height="3" fill={color} />
    <rect x="2" y="2" width="2" height="2" fill={highlight} />
  </svg>
);

const PixelCurseShardSprite: React.FC<{ color: string; core: string }> = ({ color, core }) => (
  <svg viewBox="0 0 8 8" className="w-full h-full pixel-art" shapeRendering="crispEdges" aria-hidden="true">
    <rect x="3" y="0" width="2" height="8" fill={color} />
    <rect x="2" y="2" width="4" height="4" fill={color} />
    <rect x="3" y="3" width="2" height="2" fill={core} />
  </svg>
);

interface ParticleSpec {
  id: number;
  leftPct: number;
  topPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  driftX: string;
  driftY: string;
  waveY: string;
  spinDeg: string;
  mode: 'fall' | 'rise' | 'glide' | 'twinkle';
  variant: number;
}

function buildParticles(count: number, faction: WinnerFaction): ParticleSpec[] {
  const items: ParticleSpec[] = [];
  for (let i = 0; i < count; i += 1) {
    const seed = (i * 37 + 13) % 100;
    const seed2 = (i * 53 + 7) % 100;
    const isGlide = faction === 'vampire' && i % 4 === 0;
    const isTwinkle = i % 5 === 4;
    const mode: ParticleSpec['mode'] = isGlide
      ? 'glide'
      : isTwinkle
        ? 'twinkle'
        : faction === 'werewolf' || faction === 'fallen_dark'
          ? 'rise'
          : 'fall';

    items.push({
      id: i,
      leftPct: (i * 19 + seed) % 96 + 2,
      topPct: (i * 23 + seed2) % 88 + 4,
      sizePx: isGlide ? 26 + (i % 3) * 6 : 14 + (i % 4) * 5,
      durationSec: isGlide
        ? 5.4 + (i % 4) * 1.1
        : isTwinkle
          ? 1.8 + (i % 3) * 0.6
          : 4.2 + (i % 5) * 0.9,
      delaySec: -((i * 0.65) % 5.5),
      driftX: `${((seed % 70) - 35)}px`,
      driftY: `${((seed2 % 50) - 25)}px`,
      waveY: `${((i % 2 === 0 ? -1 : 1) * (18 + (i % 3) * 10))}px`,
      spinDeg: `${((i % 2 === 0 ? 1 : -1) * (120 + (i % 3) * 90))}deg`,
      mode,
      variant: i % 4,
    });
  }
  return items;
}

interface VictoryCelebrationBackdropProps {
  faction: WinnerFaction;
  intense?: boolean;
}

export const VictoryCelebrationBackdrop: React.FC<VictoryCelebrationBackdropProps> = ({
  faction,
  intense = false,
}) => {
  const theme = FACTION_VICTORY_THEMES[faction];
  const particleCount = intense ? 30 : 20;
  const particles = React.useMemo(
    () => buildParticles(particleCount, faction),
    [particleCount, faction]
  );

  return (
    <div
      className="fixed inset-0 pointer-events-none overflow-hidden z-0"
      aria-hidden="true"
    >
      {/* Faction Ambient Glow */}
      <div className={`absolute inset-0 ${theme.ambientGradientClass}`} />
      {intense && <div className={`absolute inset-0 ${theme.radialGlowClass}`} />}

      {/* Pixel-art Moon / Crest Silhouette in Top Corner */}
      {faction === 'werewolf' && (
        <div className="absolute top-6 right-8 w-20 h-20 opacity-45">
          <svg viewBox="0 0 16 16" className="w-full h-full pixel-art" shapeRendering="crispEdges">
            <rect x="4" y="1" width="8" height="14" fill="#991b1b" />
            <rect x="2" y="3" width="12" height="10" fill="#dc2626" />
            <rect x="1" y="5" width="14" height="6" fill="#ef4444" />
            <rect x="4" y="4" width="3" height="3" fill="#fca5a5" />
            <rect x="9" y="8" width="3" height="2" fill="#b91c1c" />
          </svg>
        </div>
      )}

      {faction === 'vampire' && (
        <div className="absolute top-6 right-8 w-20 h-20 opacity-45">
          <svg viewBox="0 0 16 16" className="w-full h-full pixel-art" shapeRendering="crispEdges">
            <rect x="5" y="1" width="7" height="2" fill="#e9d5ff" />
            <rect x="3" y="3" width="6" height="2" fill="#d8b4fe" />
            <rect x="2" y="5" width="4" height="6" fill="#c084fc" />
            <rect x="3" y="11" width="6" height="2" fill="#a855f7" />
            <rect x="5" y="13" width="7" height="2" fill="#9333ea" />
          </svg>
        </div>
      )}

      {faction === 'adventurer' && (
        <div className="absolute top-6 right-8 w-20 h-20 opacity-45">
          <svg viewBox="0 0 16 16" className="w-full h-full pixel-art" shapeRendering="crispEdges">
            <rect x="7" y="0" width="2" height="16" fill="#fde047" />
            <rect x="0" y="7" width="16" height="2" fill="#fde047" />
            <rect x="4" y="4" width="8" height="8" fill="#fbbf24" />
            <rect x="6" y="6" width="4" height="4" fill="#fef9c3" />
          </svg>
        </div>
      )}

      {/* Flowing 16-bit Pixel Celebration Sprites */}
      {particles.map((p) => {
        const animName =
          p.mode === 'fall'
            ? 'pixel-fall'
            : p.mode === 'rise'
              ? 'pixel-rise'
              : p.mode === 'glide'
                ? 'pixel-glide'
                : 'pixel-twinkle';

        const style: React.CSSProperties = {
          left: p.mode === 'glide' ? 0 : `${p.leftPct}%`,
          top: p.mode === 'glide' || p.mode === 'twinkle' ? `${p.topPct}%` : 0,
          width: `${p.sizePx}px`,
          height: `${p.sizePx}px`,
          animationName: animName,
          animationDuration: `${p.durationSec}s`,
          animationDelay: `${p.delaySec}s`,
          animationTimingFunction: p.mode === 'twinkle' ? 'ease-in-out' : 'linear',
          animationIterationCount: 'infinite',
          ['--drift-x' as string]: p.driftX,
          ['--drift-y' as string]: p.driftY,
          ['--wave-y' as string]: p.waveY,
          ['--spin-deg' as string]: p.spinDeg,
        };

        return (
          <div key={p.id} className="absolute will-change-transform" style={style}>
            {faction === 'adventurer' &&
              (p.variant === 0 ? (
                <PixelStarSprite color="#fbbf24" core="#fef9c3" />
              ) : p.variant === 1 ? (
                <PixelCoinSprite />
              ) : p.variant === 2 ? (
                <PixelConfettiSprite color="#34d399" accent="#a7f3d0" />
              ) : (
                <PixelConfettiSprite color="#fbbf24" accent="#fde68a" />
              ))}

            {faction === 'werewolf' &&
              (p.variant === 0 ? (
                <PixelEmberSprite color="#ef4444" core="#fb923c" />
              ) : p.variant === 1 ? (
                <PixelClawSparkSprite />
              ) : p.variant === 2 ? (
                <PixelBloodMoonOrbSprite />
              ) : (
                <PixelEmberSprite color="#f97316" core="#fde047" />
              ))}

            {faction === 'vampire' &&
              (p.mode === 'glide' ? (
                <PixelBatSprite />
              ) : p.variant === 0 ? (
                <PixelRosePetalSprite color="#e11d48" highlight="#fda4af" />
              ) : p.variant === 1 ? (
                <PixelStarSprite color="#c084fc" core="#fae8ff" />
              ) : (
                <PixelRosePetalSprite color="#9333ea" highlight="#e9d5ff" />
              ))}

            {faction === 'fallen_dark' &&
              (p.variant === 0 ? (
                <PixelCurseShardSprite color="#e879f9" core="#fae8ff" />
              ) : p.variant === 1 ? (
                <PixelEmberSprite color="#db2777" core="#f5d0fe" />
              ) : (
                <PixelStarSprite color="#c026d3" core="#fdf4ff" />
              ))}
          </div>
        );
      })}
    </div>
  );
};
