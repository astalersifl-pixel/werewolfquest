import React, { useState } from 'react';
import {
  AdventurerTrait,
  ROLE_LABELS,
  Role,
  TRAIT_LABELS,
} from '../types/game';

export const PIXEL_TITLE_BG_URL = '/src/assets/images/fantasy_title_vista_1795956296601.jpg';

export const SCENE_BACKDROPS = {
  title: '/src/assets/images/fantasy_title_vista_1795956296601.jpg',
  work: '/src/assets/images/fantasy_bg_work_1795956297005.jpg',
  shop: '/src/assets/images/fantasy_bg_shop_1795956296926.jpg',
  informant: '/src/assets/images/fantasy_bg_informant_1795956297323.jpg',
  alley: '/src/assets/images/fantasy_bg_alley_1795956297234.jpg',
  day: '/src/assets/images/fantasy_bg_day_hall_1795956299157.jpg',
} as const;

export const ROLE_PIXEL_IMAGES: Record<Role, string> = {
  adventurer: '/src/assets/images/pixel_role_adventurer_1795955622626.jpg',
  werewolf: '/src/assets/images/pixel_role_werewolf_1795955622839.jpg',
  accomplice: '/src/assets/images/pixel_role_accomplice_1795955624103.jpg',
  vampire: '/src/assets/images/pixel_role_vampire_1795955624026.jpg',
};

export const TRAIT_ADDICT_PIXEL_IMAGE = '/src/assets/images/pixel_trait_addict_1795955623942.jpg';

const RolePixelSvg: React.FC<{ role: Role }> = ({ role }) => {
  if (role === 'werewolf') {
    // Fierce silver-gray werewolf under pale moon with glowing amber eyes & fangs
    return (
      <svg viewBox="0 0 16 16" className="w-full h-full pixel-art" shapeRendering="crispEdges" aria-hidden="true">
        <rect width="16" height="16" fill="#131926" />
        {/* Moon */}
        <rect x="11" y="1" width="4" height="4" fill="#fef08a" />
        <rect x="12" y="2" width="2" height="2" fill="#fde047" />
        {/* Pointed Wolf Ears */}
        <rect x="3" y="2" width="2" height="3" fill="#475569" />
        <rect x="4" y="3" width="1" height="2" fill="#94a3b8" />
        <rect x="10" y="2" width="2" height="3" fill="#475569" />
        <rect x="10" y="3" width="1" height="2" fill="#94a3b8" />
        {/* Fur Mane & Head */}
        <rect x="3" y="5" width="9" height="6" fill="#64748b" />
        <rect x="4" y="4" width="7" height="6" fill="#94a3b8" />
        <rect x="5" y="6" width="5" height="4" fill="#cbd5e1" />
        {/* Glowing Eyes */}
        <rect x="4" y="6" width="2" height="1" fill="#f59e0b" />
        <rect x="9" y="6" width="2" height="1" fill="#f59e0b" />
        <rect x="5" y="6" width="1" height="1" fill="#fef08a" />
        <rect x="9" y="6" width="1" height="1" fill="#fef08a" />
        {/* Snout & Fangs */}
        <rect x="6" y="8" width="3" height="1" fill="#1e293b" />
        <rect x="5" y="10" width="5" height="2" fill="#1e293b" />
        <rect x="5" y="10" width="1" height="2" fill="#f8fafc" />
        <rect x="9" y="10" width="1" height="2" fill="#f8fafc" />
        {/* Wolf Shoulders & Claws */}
        <rect x="2" y="12" width="11" height="4" fill="#334155" />
        <rect x="4" y="12" width="7" height="4" fill="#475569" />
        <rect x="2" y="14" width="2" height="2" fill="#cbd5e1" />
        <rect x="11" y="14" width="2" height="2" fill="#cbd5e1" />
      </svg>
    );
  }
  if (role === 'accomplice') {
    // Hooded dark spy/cultist with gleaming amber eye & concealed hand axe
    return (
      <svg viewBox="0 0 16 16" className="w-full h-full pixel-art" shapeRendering="crispEdges" aria-hidden="true">
        <rect width="16" height="16" fill="#1b1116" />
        {/* Hood */}
        <rect x="4" y="2" width="7" height="2" fill="#7f1d1d" />
        <rect x="3" y="4" width="9" height="4" fill="#991b1b" />
        <rect x="4" y="5" width="7" height="4" fill="#1e1b2e" />
        {/* Mask & Glinting Eye */}
        <rect x="5" y="6" width="5" height="3" fill="#0f172a" />
        <rect x="6" y="7" width="1" height="1" fill="#fbbf24" />
        <rect x="9" y="7" width="1" height="1" fill="#fbbf24" />
        {/* Cloak */}
        <rect x="2" y="9" width="10" height="7" fill="#450a0a" />
        <rect x="4" y="10" width="6" height="6" fill="#7f1d1d" />
        {/* Concealed Axe */}
        <rect x="12" y="6" width="3" height="3" fill="#cbd5e1" />
        <rect x="13" y="7" width="2" height="1" fill="#f8fafc" />
        <rect x="12" y="9" width="1" height="6" fill="#92400e" />
      </svg>
    );
  }
  if (role === 'vampire') {
    // Aristocratic pale vampire with crimson cape collar, fangs & bat accent
    return (
      <svg viewBox="0 0 16 16" className="w-full h-full pixel-art" shapeRendering="crispEdges" aria-hidden="true">
        <rect width="16" height="16" fill="#160f22" />
        {/* Small Bat Silhouette */}
        <rect x="1" y="2" width="1" height="1" fill="#c084fc" />
        <rect x="2" y="3" width="2" height="1" fill="#a855f7" />
        <rect x="4" y="2" width="1" height="1" fill="#c084fc" />
        {/* Slicked Dark Hair */}
        <rect x="5" y="2" width="6" height="2" fill="#1e1b4b" />
        <rect x="4" y="3" width="8" height="2" fill="#312e81" />
        {/* Pale Face & Crimson Eyes */}
        <rect x="5" y="5" width="6" height="5" fill="#f1f5f9" />
        <rect x="6" y="6" width="1" height="1" fill="#ef4444" />
        <rect x="9" y="6" width="1" height="1" fill="#ef4444" />
        <rect x="6" y="9" width="1" height="1" fill="#ffffff" />
        <rect x="9" y="9" width="1" height="1" fill="#ffffff" />
        {/* High Cape Collar */}
        <rect x="2" y="7" width="2" height="5" fill="#991b1b" />
        <rect x="12" y="7" width="2" height="5" fill="#991b1b" />
        <rect x="3" y="10" width="10" height="6" fill="#7f1d1d" />
        <rect x="6" y="10" width="4" height="6" fill="#1e1b4b" />
        <rect x="7" y="11" width="2" height="2" fill="#dc2626" />
      </svg>
    );
  }
  // Adventurer: classic RPG hero in green tunic, brown hair, lantern/sword crest
  return (
    <svg viewBox="0 0 16 16" className="w-full h-full pixel-art" shapeRendering="crispEdges" aria-hidden="true">
      <rect width="16" height="16" fill="#141c24" />
      {/* Hair */}
      <rect x="5" y="2" width="6" height="2" fill="#b45309" />
      <rect x="4" y="3" width="8" height="2" fill="#92400e" />
      {/* Face */}
      <rect x="5" y="5" width="6" height="4" fill="#fed7aa" />
      <rect x="6" y="6" width="1" height="1" fill="#1e293b" />
      <rect x="9" y="6" width="1" height="1" fill="#1e293b" />
      <rect x="7" y="8" width="2" height="1" fill="#ea580c" />
      {/* Tunic & Armor */}
      <rect x="3" y="9" width="10" height="7" fill="#15803d" />
      <rect x="5" y="9" width="6" height="7" fill="#166534" />
      <rect x="4" y="10" width="2" height="2" fill="#94a3b8" />
      <rect x="7" y="11" width="2" height="2" fill="#f59e0b" />
      {/* Torch / Sword */}
      <rect x="13" y="4" width="1" height="7" fill="#e2e8f0" />
      <rect x="12" y="11" width="3" height="1" fill="#f59e0b" />
      <rect x="13" y="12" width="1" height="3" fill="#78350f" />
    </svg>
  );
};

export const TraitPixelSvg: React.FC<{ trait: AdventurerTrait }> = ({ trait }) => {
  switch (trait) {
    case 'demon_possessed':
      // Wolf-possessed (狼憑き): wolf ears, shadowy wolf-pelt cowl, glowing crimson wolf eyes & fangs
      return (
        <svg viewBox="0 0 16 16" className="w-full h-full pixel-art" shapeRendering="crispEdges" aria-hidden="true">
          <rect width="16" height="16" fill="#18121e" />
          {/* Wolf Aura Sparks */}
          <rect x="1" y="3" width="1" height="1" fill="#ef4444" />
          <rect x="14" y="2" width="1" height="1" fill="#a855f7" />
          {/* Pointed Wolf Ears */}
          <rect x="3" y="1" width="2" height="3" fill="#475569" />
          <rect x="4" y="2" width="1" height="2" fill="#94a3b8" />
          <rect x="11" y="1" width="2" height="3" fill="#475569" />
          <rect x="11" y="2" width="1" height="2" fill="#94a3b8" />
          {/* Wolf Hood / Fur */}
          <rect x="3" y="4" width="10" height="6" fill="#64748b" />
          <rect x="4" y="4" width="8" height="3" fill="#94a3b8" />
          {/* Shadowy Face & Glowing Wolf Eyes */}
          <rect x="5" y="6" width="6" height="4" fill="#1e293b" />
          <rect x="5" y="7" width="2" height="1" fill="#ef4444" />
          <rect x="9" y="7" width="2" height="1" fill="#ef4444" />
          <rect x="6" y="7" width="1" height="1" fill="#fde047" />
          <rect x="9" y="7" width="1" height="1" fill="#fde047" />
          {/* Wolf Snout & Fangs */}
          <rect x="6" y="9" width="4" height="2" fill="#334155" />
          <rect x="6" y="10" width="1" height="1" fill="#f8fafc" />
          <rect x="9" y="10" width="1" height="1" fill="#f8fafc" />
          {/* Pelt Cloak */}
          <rect x="3" y="11" width="10" height="5" fill="#475569" />
          <rect x="5" y="11" width="6" height="5" fill="#7f1d1d" />
          <rect x="7" y="12" width="2" height="3" fill="#991b1b" />
        </svg>
      );
    case 'good_person':
      // Kind adventurer holding a gleaming gold coin & heart emblem
      return (
        <svg viewBox="0 0 16 16" className="w-full h-full pixel-art" shapeRendering="crispEdges" aria-hidden="true">
          <rect width="16" height="16" fill="#13222b" />
          {/* Hair & Face */}
          <rect x="4" y="2" width="6" height="2" fill="#d97706" />
          <rect x="4" y="4" width="6" height="4" fill="#fed7aa" />
          <rect x="5" y="5" width="1" height="1" fill="#1e293b" />
          <rect x="8" y="5" width="1" height="1" fill="#1e293b" />
          <rect x="6" y="7" width="2" height="1" fill="#ea580c" />
          {/* Tunic */}
          <rect x="3" y="8" width="8" height="6" fill="#0284c7" />
          <rect x="5" y="9" width="4" height="5" fill="#38bdf8" />
          {/* Gleaming Gold Coin */}
          <rect x="11" y="7" width="4" height="4" fill="#f59e0b" />
          <rect x="12" y="8" width="2" height="2" fill="#fde047" />
          {/* Heart spark */}
          <rect x="11" y="3" width="1" height="1" fill="#fb7185" />
          <rect x="13" y="3" width="1" height="1" fill="#fb7185" />
          <rect x="11" y="4" width="3" height="1" fill="#f43f5e" />
          <rect x="12" y="5" width="1" height="1" fill="#f43f5e" />
        </svg>
      );
    case 'fallen_dark':
      // Mischievous pixel jester cap with golden bells & eerie teru-teru grin
      return (
        <svg viewBox="0 0 16 16" className="w-full h-full pixel-art" shapeRendering="crispEdges" aria-hidden="true">
          <rect width="16" height="16" fill="#1b1122" />
          {/* Two-pronged Jester Hat + Golden Bells */}
          <rect x="2" y="2" width="2" height="2" fill="#facc15" />
          <rect x="12" y="2" width="2" height="2" fill="#facc15" />
          <rect x="3" y="3" width="3" height="3" fill="#c026d3" />
          <rect x="10" y="3" width="3" height="3" fill="#e11d48" />
          <rect x="5" y="4" width="6" height="2" fill="#a21caf" />
          {/* Pale Teru-Teru Head */}
          <rect x="5" y="6" width="6" height="5" fill="#f5efe8" />
          {/* Mischievous Eyes & Grin */}
          <rect x="6" y="7" width="1" height="2" fill="#be123c" />
          <rect x="9" y="7" width="1" height="2" fill="#be123c" />
          <rect x="6" y="10" width="4" height="1" fill="#701a75" />
          {/* Ruffled Jester Collar & Teru-Teru Cloak */}
          <rect x="4" y="11" width="8" height="1" fill="#fde047" />
          <rect x="4" y="12" width="3" height="3" fill="#c026d3" />
          <rect x="7" y="12" width="2" height="3" fill="#f5efe8" />
          <rect x="9" y="12" width="3" height="3" fill="#e11d48" />
        </svg>
      );
    case 'elder':
      // Wise white-bearded RPG elder with crooked wooden staff & spectacles
      return (
        <svg viewBox="0 0 16 16" className="w-full h-full pixel-art" shapeRendering="crispEdges" aria-hidden="true">
          <rect width="16" height="16" fill="#161b26" />
          {/* Cap / Hair */}
          <rect x="4" y="2" width="7" height="2" fill="#cbd5e1" />
          <rect x="3" y="4" width="8" height="2" fill="#e2e8f0" />
          {/* Face & Spectacles */}
          <rect x="4" y="6" width="6" height="3" fill="#fed7aa" />
          <rect x="4" y="7" width="2" height="1" fill="#38bdf8" />
          <rect x="8" y="7" width="2" height="1" fill="#38bdf8" />
          <rect x="6" y="7" width="2" height="1" fill="#64748b" />
          {/* Long White Beard */}
          <rect x="4" y="9" width="6" height="2" fill="#f8fafc" />
          <rect x="5" y="11" width="4" height="2" fill="#e2e8f0" />
          <rect x="6" y="13" width="2" height="1" fill="#cbd5e1" />
          {/* Robe */}
          <rect x="3" y="11" width="2" height="4" fill="#334155" />
          <rect x="9" y="11" width="2" height="4" fill="#334155" />
          {/* Wooden Staff with Amber Gem */}
          <rect x="12" y="4" width="2" height="2" fill="#f59e0b" />
          <rect x="13" y="6" width="1" height="9" fill="#92400e" />
        </svg>
      );
    case 'addict':
      // Fallback pixel SVG of potion bottles & coins
      return (
        <svg viewBox="0 0 16 16" className="w-full h-full pixel-art" shapeRendering="crispEdges" aria-hidden="true">
          <rect width="16" height="16" fill="#24102b" />
          <rect x="4" y="2" width="3" height="2" fill="#92400e" />
          <rect x="3" y="4" width="5" height="2" fill="#e2e8f0" />
          <rect x="2" y="6" width="7" height="7" fill="#c026d3" />
          <rect x="3" y="7" width="5" height="5" fill="#e879f9" />
          <rect x="10" y="9" width="4" height="4" fill="#f59e0b" />
          <rect x="11" y="10" width="2" height="2" fill="#fde047" />
        </svg>
      );
    case 'normal':
    default:
      // Classic hero shield & steel sword emblem
      return (
        <svg viewBox="0 0 16 16" className="w-full h-full pixel-art" shapeRendering="crispEdges" aria-hidden="true">
          <rect width="16" height="16" fill="#131c29" />
          {/* Sword behind */}
          <rect x="7" y="1" width="2" height="11" fill="#e2e8f0" />
          <rect x="5" y="10" width="6" height="1" fill="#f59e0b" />
          <rect x="7" y="11" width="2" height="3" fill="#78350f" />
          {/* Knight Shield */}
          <rect x="4" y="4" width="8" height="6" fill="#1d4ed8" />
          <rect x="5" y="5" width="6" height="4" fill="#3b82f6" />
          <rect x="7" y="5" width="2" height="5" fill="#fde047" />
          <rect x="5" y="7" width="6" height="1" fill="#fde047" />
          <rect x="5" y="10" width="6" height="2" fill="#1e40af" />
          <rect x="6" y="12" width="4" height="1" fill="#1e3a8a" />
        </svg>
      );
  }
};

interface RoleArtworkProps {
  role: Role;
  sizeClass?: string;
  className?: string;
}

export const RoleArtwork: React.FC<RoleArtworkProps> = ({
  role,
  sizeClass = 'w-12 h-12',
  className = '',
}) => (
  <div
    className={`${sizeClass} rounded-lg overflow-hidden bg-[#19130f] border-2 border-amber-100/20 pixel-frame shrink-0 ${className}`}
    title={ROLE_LABELS[role]}
    aria-label={ROLE_LABELS[role]}
  >
    <RolePixelSvg role={role} />
  </div>
);

interface TraitArtworkProps {
  trait: AdventurerTrait;
  sizeClass?: string;
  className?: string;
}

export const TraitArtwork: React.FC<TraitArtworkProps> = ({
  trait,
  sizeClass = 'w-10 h-10',
  className = '',
}) => (
  <div
    className={`${sizeClass} rounded-lg overflow-hidden bg-[#19130f] border-2 shrink-0 pixel-frame ${
      trait === 'addict'
        ? 'border-fuchsia-400/70'
        : trait === 'fallen_dark' || trait === 'demon_possessed'
          ? 'border-red-400/50'
          : trait === 'elder'
            ? 'border-sky-300/50'
            : 'border-amber-300/45'
    } ${className}`}
    title={`特性：${TRAIT_LABELS[trait]}`}
    aria-label={`特性：${TRAIT_LABELS[trait]}`}
  >
    <TraitPixelSvg trait={trait} />
  </div>
);

interface SceneBackdropProps {
  src: string;
  alt: string;
  opacityClass?: string;
  scrimClass?: string;
}

export const SceneBackdrop: React.FC<SceneBackdropProps> = ({
  src,
  alt,
  opacityClass = 'opacity-50',
  scrimClass = 'bg-gradient-to-b from-[#241b15]/48 via-[#211813]/64 to-[#1b1410]/82',
}) => {
  const [err, setErr] = useState(false);

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
      {!err ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setErr(true)}
          className={`w-full h-full object-cover pixel-art ${opacityClass}`}
        />
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-amber-900/35 via-[#241b15] to-[#1e1713]" />
      )}
      <div className={`absolute inset-0 ${scrimClass}`} />
    </div>
  );
};
