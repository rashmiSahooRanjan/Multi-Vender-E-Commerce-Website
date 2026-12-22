import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Eye,
  RotateCcw,
  RotateCw,
  ShoppingBag,
  Sparkles,
  User,
  X,
  ZoomIn,
} from 'lucide-react';
import { formatINR } from '@mosaicmarket/shared';
import { Badge, Button, cn } from './ui/Primitives';

export type PersonaId = 'male' | 'female' | 'child' | 'adult' | 'young' | 'old';
export type OutfitStyleId = 'casual' | 'formal' | 'festive' | 'athletic' | 'minimal';
export type TryOnKind =
  | 'shoes'
  | 'bottle'
  | 'headphones'
  | 'earbuds'
  | 'glasses'
  | 'watch'
  | 'shirt'
  | 'pants'
  | 'backpack'
  | 'mug'
  | 'kettle'
  | 'speaker'
  | 'lamp'
  | 'journal'
  | 'laptop_gear'
  | 'charger'
  | 'monitor'
  | 'generic';

interface PersonaConfig {
  id: PersonaId;
  label: string;
  subtitle: string;
  skin: string;
  skinShade: string;
  hair: string;
  scaleY: number;
  shoulderW: number;
  chestW: number;
  waistW: number;
  hipW: number;
  headRx: number;
  headRy: number;
  hasBeard?: boolean;
  hasLongHair?: boolean;
  hasGlasses?: boolean;
  hasCane?: boolean;
}

const PERSONAS: PersonaConfig[] = [
  { id: 'male', label: 'Male', subtitle: 'Adult Man • 5\'10"', skin: '#E1B592', skinShade: '#C4926B', hair: '#211C19', scaleY: 1.0, shoulderW: 98, chestW: 90, waistW: 72, hipW: 76, headRx: 21, headRy: 26, hasBeard: true },
  { id: 'female', label: 'Female', subtitle: 'Adult Woman • 5\'5"', skin: '#E9C1A4', skinShade: '#CE9F7D', hair: '#2E1F1A', scaleY: 0.94, shoulderW: 80, chestW: 76, waistW: 56, hipW: 84, headRx: 19, headRy: 24, hasLongHair: true },
  { id: 'child', label: 'Child', subtitle: 'Kid • 4\'2"', skin: '#EEC8AB', skinShade: '#D4A886', hair: '#3B281E', scaleY: 0.72, shoulderW: 66, chestW: 62, waistW: 56, hipW: 58, headRx: 22, headRy: 25 },
  { id: 'adult', label: 'Adult', subtitle: 'Standard • 5\'7"', skin: '#D7A882', skinShade: '#B88760', hair: '#1E1B18', scaleY: 0.97, shoulderW: 88, chestW: 82, waistW: 66, hipW: 72, headRx: 20, headRy: 25 },
  { id: 'young', label: 'Young Person', subtitle: 'College / Youth • 5\'9"', skin: '#E2B694', skinShade: '#C69671', hair: '#181820', scaleY: 0.98, shoulderW: 86, chestW: 80, waistW: 62, hipW: 68, headRx: 20, headRy: 25 },
  { id: 'old', label: 'Old Person', subtitle: 'Senior • 5\'6"', skin: '#DFB699', skinShade: '#C29678', hair: '#C5CBD3', scaleY: 0.92, shoulderW: 84, chestW: 80, waistW: 74, hipW: 74, headRx: 20, headRy: 25, hasGlasses: true, hasCane: true },
];

const OUTFIT_STYLES: { id: OutfitStyleId; label: string; top: string; topDark: string; bottom: string; shoe: string; matchTip: string; score: number }[] = [
  { id: 'casual', label: 'Casual Denim', top: '#F1F5F9', topDark: '#CBD5E1', bottom: '#2563EB', shoe: '#334155', matchTip: 'Clean neutral tee & denim let the product stand out clearly.', score: 94 },
  { id: 'formal', label: 'Office Formal', top: '#334155', topDark: '#0F172A', bottom: '#1E293B', shoe: '#0F172A', matchTip: 'Tailored slate formalwear highlights metallic & leather details.', score: 91 },
  { id: 'festive', label: 'Festive Warm', top: '#D97706', topDark: '#92400E', bottom: '#FEF3C7', shoe: '#78350F', matchTip: 'Warm amber & ivory complement handmade & ethnic pieces.', score: 89 },
  { id: 'athletic', label: 'Athletic / Gym', top: '#0F766E', topDark: '#115E59', bottom: '#1E293B', shoe: '#0D9488', matchTip: 'Sporty teal & joggers pair seamlessly with runners & audio.', score: 93 },
  { id: 'minimal', label: 'All-Black Minimal', top: '#18181B', topDark: '#09090B', bottom: '#27272A', shoe: '#09090B', matchTip: 'Monochrome black makes vibrant products pop effortlessly.', score: 96 },
];

function detectTryOnKind(product: { title?: string; categorySlug?: string; tags?: string[] }): TryOnKind {
  const hay = `${product.title || ''} ${product.categorySlug || ''} ${(product.tags || []).join(' ')}`.toLowerCase();
  if (/(shoe|sneaker|footwear|loafer|boot|sandal|runner)/.test(hay)) return 'shoes';
  if (/(bottle|flask|sipper|tumbler|hydration)/.test(hay)) return 'bottle';
  if (/(mug|cup|ceramic)/.test(hay)) return 'mug';
  if (/(kettle)/.test(hay)) return 'kettle';
  if (/(earbud|tws|airpod)/.test(hay)) return 'earbuds';
  if (/(headphone|headset|anc)/.test(hay)) return 'headphones';
  if (/(glass|sunglass|eyewear|spectacle)/.test(hay)) return 'glasses';
  if (/(watch|smartwatch|band)/.test(hay)) return 'watch';
  if (/(backpack|bag|satchel|duffel)/.test(hay)) return 'backpack';
  if (/(chino|jean|trouser|pant|skirt)/.test(hay)) return 'pants';
  if (/(shirt|overshirt|kurta|jacket|hoodie|t-shirt|tee|top|blazer|dress)/.test(hay)) return 'shirt';
  if (/(speaker|echopod)/.test(hay)) return 'speaker';
  if (/(lamp|light)/.test(hay)) return 'lamp';
  if (/(journal|notebook|diary|pen)/.test(hay)) return 'journal';
  if (/(monitor|display)/.test(hay)) return 'monitor';
  if (/(charger|gan|adapter|powerbank)/.test(hay)) return 'charger';
  if (/(keyboard|mouse|stand|laptop)/.test(hay)) return 'laptop_gear';
  return 'generic';
}

const KIND_LABELS: Record<TryOnKind, string> = {
  shoes: 'Worn on Both Feet',
  bottle: 'Held in Hand (Actual Scale)',
  headphones: 'Worn Over Head & Ears',
  earbuds: 'Fitted in Ears',
  glasses: 'Worn on Face / Eyes',
  watch: 'Worn on Left Wrist',
  shirt: 'Worn as Upper Outfit',
  pants: 'Worn as Lower Outfit',
  backpack: 'Worn Across Shoulders',
  mug: 'Held in Hand',
  kettle: 'Held by Handle',
  speaker: 'Held in Hand (Size Check)',
  lamp: 'Beside Person (Desk Scale)',
  journal: 'Held in Hand',
  monitor: 'Side Scale Preview',
  charger: 'Held in Hand (Pocket Size)',
  laptop_gear: 'Held / Carried Scale',
  generic: 'Held in Hand (Scale Preview)',
};

const HANDS_UP_KINDS = new Set<TryOnKind>([
  'bottle',
  'mug',
  'kettle',
  'speaker',
  'journal',
  'charger',
  'laptop_gear',
  'generic',
]);

function inferProductColors(product: { title?: string; tags?: string[]; categorySlug?: string }, kind: TryOnKind): { primary: string; secondary: string; accent: string } {
  const txt = `${product.title || ''} ${(product.tags || []).join(' ')}`.toLowerCase();
  if (/red|crimson|maroon|scarlet/.test(txt)) return { primary: '#DC2626', secondary: '#FFFFFF', accent: '#111827' };
  if (/blue|navy|denim|cobalt/.test(txt)) return { primary: '#1D4ED8', secondary: '#EFF6FF', accent: '#0F172A' };
  if (/teal|cyan|aqua|mint/.test(txt)) return { primary: '#0F766E', secondary: '#CCFBF1', accent: '#134E4A' };
  if (/green|olive|emerald|forest/.test(txt)) return { primary: '#15803D', secondary: '#DCFCE7', accent: '#14532D' };
  if (/charcoal|grey|gray|slate|steel|silver|matte/.test(txt)) return { primary: '#374151', secondary: '#E5E7EB', accent: '#111827' };
  if (/black|obsidian|onyx|dark/.test(txt)) return { primary: '#18181B', secondary: '#F4F4F5', accent: '#EF4444' };
  if (/brown|tan|leather|terracotta|brass|copper/.test(txt)) return { primary: '#B45309', secondary: '#FEF3C7', accent: '#451A03' };
  if (/white|cream|ivory|linen|cotton/.test(txt)) return { primary: '#E7E5E4', secondary: '#FFFFFF', accent: '#78716C' };
  if (/gold|amber|yellow|mustard/.test(txt)) return { primary: '#D97706', secondary: '#FEF9C3', accent: '#78350F' };

  // Smart aesthetic defaults per product type
  switch (kind) {
    case 'shoes':
      return { primary: '#DC2626', secondary: '#FFFFFF', accent: '#18181B' };
    case 'bottle':
      return { primary: '#0F766E', secondary: '#CBD5E1', accent: '#111827' };
    case 'headphones':
    case 'earbuds':
      return { primary: '#1E293B', secondary: '#94A3B8', accent: '#0D9488' };
    case 'watch':
      return { primary: '#1E293B', secondary: '#F8FAFC', accent: '#B45309' };
    case 'mug':
      return { primary: '#C2410C', secondary: '#FDE68A', accent: '#7C2D12' };
    case 'kettle':
      return { primary: '#94A3B8', secondary: '#1E293B', accent: '#0F766E' };
    case 'shirt':
      return { primary: '#E7E5E4', secondary: '#A8A29E', accent: '#57534E' };
    case 'pants':
      return { primary: '#334155', secondary: '#1E293B', accent: '#0F172A' };
    case 'backpack':
      return { primary: '#1F2937', secondary: '#4B5563', accent: '#0F766E' };
    default:
      return { primary: '#0F766E', secondary: '#E2E8F0', accent: '#111827' };
  }
}

/** Realistic 3D Shoe drawn directly on each foot (no white box!) */
function WornShoe({ x, y, flip, colors }: { x: number; y: number; flip?: boolean; colors: { primary: string; secondary: string; accent: string } }) {
  return (
    <g transform={`translate(${x}, ${y}) ${flip ? 'scale(-1, 1)' : ''}`}>
      {/* Sole shadow */}
      <ellipse cx="4" cy="14" rx="22" ry="4.5" fill="rgba(15,23,42,0.28)" />
      {/* Outsole */}
      <path d="M -16 6 L 20 6 Q 27 6 26 12 L -16 12 Q -21 12 -18 6 Z" fill={colors.secondary} stroke="#1E293B" strokeWidth="1" />
      {/* Sneaker upper body */}
      <path
        d="M -16 6 L -15 -10 Q -8 -14 -2 -7 L 6 -2 L 18 0 Q 26 1 25 6 Z"
        fill={colors.primary}
        stroke="#0F172A"
        strokeWidth="0.9"
      />
      {/* Toe overlay */}
      <path d="M 8 0 Q 24 1 25 6 L 6 6 Q 5 2 8 0 Z" fill={colors.secondary} opacity="0.9" />
      {/* Side stripe accent */}
      <path d="M -8 1 Q 2 4 10 -1" fill="none" stroke={colors.accent} strokeWidth="2.4" strokeLinecap="round" />
      {/* Laces */}
      <path d="M -3 -5 L 1 -3 M 1 -3 L 5 -1" stroke={colors.secondary} strokeWidth="1.6" strokeLinecap="round" />
    </g>
  );
}

/** Realistic Hand-Held Product drawn right inside the bent right hand! */
function HeldProduct({ kind, x, y, colors }: { kind: TryOnKind; x: number; y: number; colors: { primary: string; secondary: string; accent: string } }) {
  if (kind === 'bottle') {
    return (
      <g transform={`translate(${x}, ${y}) rotate(-10)`}>
        {/* Insulated Steel Flask */}
        <rect x="-12" y="-44" width="24" height="62" rx="8" fill={colors.primary} stroke="#0F172A" strokeWidth="1" />
        {/* Glossy highlight */}
        <rect x="-7" y="-39" width="5" height="52" rx="2.5" fill="rgba(255,255,255,0.28)" />
        {/* Neck & steel cap */}
        <rect x="-7" y="-50" width="14" height="7" rx="2" fill={colors.secondary} />
        <rect x="-9" y="-58" width="18" height="9" rx="3" fill={colors.accent} />
        {/* Loop ring */}
        <path d="M -6 -58 Q 0 -66 6 -58" fill="none" stroke={colors.accent} strokeWidth="2.5" />
      </g>
    );
  }
  if (kind === 'mug') {
    return (
      <g transform={`translate(${x}, ${y})`}>
        <path d="M 10 -12 C 24 -12, 24 8, 10 8" fill="none" stroke={colors.primary} strokeWidth="4" strokeLinecap="round" />
        <rect x="-14" y="-18" width="28" height="32" rx="5" fill={colors.primary} stroke="#0F172A" strokeWidth="0.9" />
        <ellipse cx="0" cy="-18" rx="14" ry="4" fill={colors.secondary} />
        <rect x="-14" y="-2" width="28" height="10" fill={colors.secondary} opacity="0.35" />
      </g>
    );
  }
  if (kind === 'kettle') {
    return (
      <g transform={`translate(${x}, ${y})`}>
        <path d="M 16 -20 C 30 -20, 30 14, 16 14" fill="none" stroke={colors.secondary} strokeWidth="4.5" strokeLinecap="round" />
        <path d="M -16 -10 L -28 -22 L -14 -20 Z" fill={colors.primary} />
        <path d="M -15 -22 L 15 -22 L 20 18 Q 0 24 -20 18 Z" fill={colors.primary} stroke="#0F172A" strokeWidth="1" />
        <rect x="-12" y="-26" width="24" height="5" rx="2" fill={colors.secondary} />
      </g>
    );
  }
  if (kind === 'speaker') {
    return (
      <g transform={`translate(${x}, ${y})`}>
        <rect x="-18" y="-22" width="36" height="40" rx="10" fill={colors.primary} stroke="#0F172A" strokeWidth="1" />
        <circle cx="0" cy="2" r="11" fill={colors.accent} opacity="0.65" />
        <circle cx="0" cy="2" r="5" fill={colors.secondary} />
        <rect x="-8" y="-17" width="16" height="3" rx="1.5" fill={colors.secondary} opacity="0.7" />
      </g>
    );
  }
  if (kind === 'journal') {
    return (
      <g transform={`translate(${x}, ${y}) rotate(-12)`}>
        <rect x="-16" y="-26" width="32" height="46" rx="4" fill={colors.primary} stroke="#0F172A" strokeWidth="0.9" />
        <rect x="-12" y="-26" width="3" height="46" fill={colors.accent} opacity="0.4" />
        <rect x="6" y="-22" width="3" height="42" fill="#D97706" />
      </g>
    );
  }
  if (kind === 'charger') {
    return (
      <g transform={`translate(${x}, ${y})`}>
        <rect x="-14" y="-18" width="28" height="30" rx="6" fill={colors.primary} stroke="#0F172A" strokeWidth="0.9" />
        <rect x="-8" y="12" width="3" height="10" fill="#CBD5E1" />
        <rect x="5" y="12" width="3" height="10" fill="#CBD5E1" />
        <circle cx="0" cy="-6" r="2.5" fill="#14B8A6" />
      </g>
    );
  }
  // Default sleek handheld box/gadget scale
  return (
    <g transform={`translate(${x}, ${y}) rotate(-6)`}>
      <rect x="-18" y="-22" width="36" height="36" rx="7" fill={colors.primary} stroke="#0F172A" strokeWidth="1" />
      <rect x="-12" y="-14" width="24" height="6" rx="2" fill={colors.secondary} opacity="0.75" />
      <circle cx="0" cy="4" r="6" fill={colors.secondary} opacity="0.5" />
    </g>
  );
}

/** Realistic 3D Standing Figure wearing/holding the actual product directly! */
function RealisticTryOnSVG({
  persona,
  outfit,
  kind,
  colors,
}: {
  persona: PersonaConfig;
  outfit: typeof OUTFIT_STYLES[number];
  kind: TryOnKind;
  colors: { primary: string; secondary: string; accent: string };
}) {
  const cx = 135;
  const headY = 64;
  const shoulderY = 112;
  const waistY = 208;
  const hipY = 234;
  const kneeY = 318;
  const ankleY = 386;

  const isHoldingInHand = HANDS_UP_KINDS.has(kind);
  const topColor = kind === 'shirt' ? colors.primary : outfit.top;
  const topDark = kind === 'shirt' ? colors.secondary : outfit.topDark;
  const bottomColor = kind === 'pants' ? colors.primary : outfit.bottom;

  const rightHandX = isHoldingInHand ? cx + persona.shoulderW / 2 + 28 : cx + persona.shoulderW / 2 + 12;
  const rightHandY = isHoldingInHand ? 170 : 230;

  return (
    <svg viewBox="0 0 270 435" className="w-full h-full drop-shadow-[0_22px_34px_rgba(15,23,42,0.22)] select-none" aria-label={persona.label}>
      <defs>
        <linearGradient id={`skin3d-${persona.id}`} x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0%" stopColor={persona.skin} />
          <stop offset="100%" stopColor={persona.skinShade} />
        </linearGradient>
        <linearGradient id={`top3d-${kind}-${outfit.id}`} x1="0" y1="0" x2="1" y2="0.5">
          <stop offset="0%" stopColor={topColor} />
          <stop offset="100%" stopColor={topDark} />
        </linearGradient>
        <linearGradient id={`bot3d-${kind}-${outfit.id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={bottomColor} />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0.82" />
        </linearGradient>
        <radialGradient id="floor-oval" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#0F172A" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Studio floor shadow */}
      <ellipse cx={cx} cy="410" rx="76" ry="13" fill="url(#floor-oval)" />

      {/* Side prop for lamp / monitor so scale reads realistically next to person */}
      {kind === 'lamp' && (
        <g transform="translate(216, 255)">
          <rect x="-12" y="135" width="44" height="6" rx="3" fill="#334155" />
          <path d="M 10 135 L 10 42 L -6 -2" fill="none" stroke={colors.primary} strokeWidth="5" strokeLinecap="round" />
          <path d="M -20 -8 L 12 -14 L 4 8 L -22 10 Z" fill={colors.primary} stroke="#0F172A" strokeWidth="1" />
          <ellipse cx="-8" cy="14" rx="18" ry="8" fill="#FEF08A" opacity="0.55" />
        </g>
      )}
      {kind === 'monitor' && (
        <g transform="translate(198, 178)">
          <rect x="0" y="0" width="66" height="44" rx="4" fill="#0F172A" stroke="#475569" strokeWidth="2" />
          <rect x="4" y="4" width="58" height="34" rx="2" fill="#0F766E" opacity="0.45" />
          <rect x="28" y="44" width="10" height="12" fill="#334155" />
          <rect x="18" y="54" width="30" height="4" rx="2" fill="#475569" />
        </g>
      )}

      <g transform={`translate(${cx}, 406) scale(${persona.scaleY}) translate(${-cx}, -406)`}>
        {/* Backpack behind torso */}
        {kind === 'backpack' && (
          <rect
            x={cx - persona.shoulderW / 2 - 12}
            y={shoulderY - 4}
            width={persona.shoulderW + 24}
            height="108"
            rx="22"
            fill={colors.primary}
            stroke={colors.accent}
            strokeWidth="2"
          />
        )}

        {/* Long Hair Back (Female) */}
        {persona.hasLongHair && (
          <path
            d={`M ${cx - 25} ${headY - 8} C ${cx - 38} ${headY + 34}, ${cx - 36} ${headY + 68}, ${cx - 22} ${headY + 76} L ${cx + 22} ${headY + 76} C ${cx + 36} ${headY + 68}, ${cx + 38} ${headY + 34}, ${cx + 25} ${headY - 8} Z`}
            fill={persona.hair}
          />
        )}

        {/* Senior Walking Cane */}
        {persona.hasCane && (
          <g stroke="#78350F" strokeWidth="5" strokeLinecap="round" fill="none">
            <path d={`M ${cx - persona.shoulderW / 2 - 16} 230 L ${cx - persona.shoulderW / 2 - 22} 402`} />
            <path d={`M ${cx - persona.shoulderW / 2 - 16} 230 Q ${cx - persona.shoulderW / 2 - 8} 218 ${cx - persona.shoulderW / 2 - 4} 230`} />
          </g>
        )}

        {/* Realistic Tapered Legs */}
        <path
          d={`M ${cx - persona.hipW / 2} ${hipY - 8} Q ${cx - 26} ${kneeY} ${cx - 24} ${ankleY} L ${cx - 7} ${ankleY} Q ${cx - 5} ${kneeY} ${cx - 3} ${hipY + 12} Z`}
          fill={`url(#bot3d-${kind}-${outfit.id})`}
        />
        <path
          d={`M ${cx + persona.hipW / 2} ${hipY - 8} Q ${cx + 26} ${kneeY} ${cx + 24} ${ankleY} L ${cx + 7} ${ankleY} Q ${cx + 5} ${kneeY} ${cx + 3} ${hipY + 12} Z`}
          fill={`url(#bot3d-${kind}-${outfit.id})`}
        />
        {/* Hip / Pelvis bridge */}
        <path
          d={`M ${cx - persona.waistW / 2 - 2} ${waistY - 4} L ${cx + persona.waistW / 2 + 2} ${waistY - 4} L ${cx + persona.hipW / 2} ${hipY + 10} L ${cx - persona.hipW / 2} ${hipY + 10} Z`}
          fill={bottomColor}
        />

        {/* Footwear: either actual 3D product shoes OR neutral outfit shoes! */}
        {kind === 'shoes' ? (
          <>
            <WornShoe x={cx - 18} y={ankleY + 2} flip colors={colors} />
            <WornShoe x={cx + 18} y={ankleY + 2} colors={colors} />
          </>
        ) : (
          <>
            <ellipse cx={cx - 17} cy={ankleY + 9} rx="15" ry="7.5" fill={outfit.shoe} />
            <ellipse cx={cx + 17} cy={ankleY + 9} rx="15" ry="7.5" fill={outfit.shoe} />
          </>
        )}

        {/* Left Arm (relaxed natural curve) */}
        <path
          d={`M ${cx - persona.shoulderW / 2 + 4} ${shoulderY + 8} Q ${cx - persona.shoulderW / 2 - 20} 174 ${cx - persona.shoulderW / 2 - 14} 226`}
          fill="none"
          stroke={`url(#skin3d-${persona.id})`}
          strokeWidth="15"
          strokeLinecap="round"
        />
        <circle cx={cx - persona.shoulderW / 2 - 14} cy={229} r="8.5" fill={`url(#skin3d-${persona.id})`} />

        {/* Watch worn cleanly around the Left Wrist! */}
        {kind === 'watch' && (
          <g transform={`translate(${cx - persona.shoulderW / 2 - 14}, 214) rotate(-8)`}>
            <rect x="-8" y="-3" width="16" height="6" rx="2" fill={colors.accent} />
            <circle cx="0" cy="0" r="7.5" fill={colors.secondary} stroke={colors.primary} strokeWidth="2.5" />
            <line x1="0" y1="0" x2="0" y2="-4" stroke={colors.primary} strokeWidth="1.2" />
            <line x1="0" y1="0" x2="3" y2="1" stroke={colors.primary} strokeWidth="1.2" />
          </g>
        )}

        {/* Sculpted Torso / Upper Garment */}
        <path
          d={`M ${cx - persona.shoulderW / 2} ${shoulderY + 12}
             Q ${cx} ${shoulderY - 12} ${cx + persona.shoulderW / 2} ${shoulderY + 12}
             Q ${cx + persona.chestW / 2 + 2} 158 ${cx + persona.waistW / 2} ${waistY + 6}
             L ${cx - persona.waistW / 2} ${waistY + 6}
             Q ${cx - persona.chestW / 2 - 2} 158 ${cx - persona.shoulderW / 2} ${shoulderY + 12} Z`}
          fill={`url(#top3d-${kind}-${outfit.id})`}
          stroke="rgba(15,23,42,0.12)"
          strokeWidth="1.2"
        />

        {/* Shirt buttons/placket when trying on shirts */}
        {kind === 'shirt' && (
          <g>
            <line x1={cx} y1={shoulderY + 10} x2={cx} y2={waistY + 2} stroke="rgba(15,23,42,0.2)" strokeWidth="2" />
            {[132, 152, 172, 192].map((by) => (
              <circle key={by} cx={cx} cy={by} r="2" fill={colors.accent} />
            ))}
          </g>
        )}

        {/* Backpack shoulder straps over torso */}
        {kind === 'backpack' && (
          <g fill="none" stroke={colors.accent} strokeWidth="8" strokeLinecap="round">
            <path d={`M ${cx - 26} ${shoulderY + 4} Q ${cx - 34} 154 ${cx - 28} 198`} />
            <path d={`M ${cx + 26} ${shoulderY + 4} Q ${cx + 34} 154 ${cx + 28} 198`} />
          </g>
        )}

        {/* Sleeves */}
        <path
          d={`M ${cx - persona.shoulderW / 2 + 2} ${shoulderY + 10} L ${cx - persona.shoulderW / 2 - 14} ${shoulderY + 44} L ${cx - persona.shoulderW / 2 + 2} ${shoulderY + 49} L ${cx - persona.shoulderW / 2 + 12} ${shoulderY + 28} Z`}
          fill={topColor}
        />
        <path
          d={`M ${cx + persona.shoulderW / 2 - 2} ${shoulderY + 10} L ${cx + persona.shoulderW / 2 + 16} ${shoulderY + 42} L ${cx + persona.shoulderW / 2} ${shoulderY + 47} L ${cx + persona.shoulderW / 2 - 12} ${shoulderY + 28} Z`}
          fill={topColor}
        />

        {/* Collar line */}
        <path
          d={`M ${cx - 14} ${shoulderY + 4} Q ${cx} ${shoulderY + 20} ${cx + 14} ${shoulderY + 4}`}
          fill="none"
          stroke="rgba(15,23,42,0.18)"
          strokeWidth="2.5"
        />

        {/* Right Arm: either raised to HOLD product OR relaxed! */}
        {isHoldingInHand ? (
          <g>
            {/* Upper arm down to elbow, forearm bent UP to grip product */}
            <path
              d={`M ${cx + persona.shoulderW / 2 - 4} ${shoulderY + 10} L ${cx + persona.shoulderW / 2 + 18} 188 L ${rightHandX} ${rightHandY}`}
              fill="none"
              stroke={`url(#skin3d-${persona.id})`}
              strokeWidth="15"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Draw the product RIGHT inside the hand! */}
            <HeldProduct kind={kind} x={rightHandX} y={rightHandY} colors={colors} />
            {/* Fingers wrapped in front of the product for realistic grip! */}
            <circle cx={rightHandX} cy={rightHandY + 1} r="8.5" fill={`url(#skin3d-${persona.id})`} />
            <path
              d={`M ${rightHandX - 7} ${rightHandY - 2} Q ${rightHandX} ${rightHandY - 6} ${rightHandX + 7} ${rightHandY - 2}`}
              fill="none"
              stroke={persona.skinShade}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </g>
        ) : (
          <g>
            <path
              d={`M ${cx + persona.shoulderW / 2 - 4} ${shoulderY + 8} Q ${cx + persona.shoulderW / 2 + 20} 174 ${rightHandX + 2} 226`}
              fill="none"
              stroke={`url(#skin3d-${persona.id})`}
              strokeWidth="15"
              strokeLinecap="round"
            />
            <circle cx={rightHandX + 2} cy={229} r="8.5" fill={`url(#skin3d-${persona.id})`} />
          </g>
        )}

        {/* Neck */}
        <rect x={cx - 10} y={headY + persona.headRy - 8} width="20" height="32" rx="8" fill={`url(#skin3d-${persona.id})`} />

        {/* Ears */}
        <circle cx={cx - persona.headRx - 1} cy={headY + 2} r="4.8" fill={persona.skinShade} />
        <circle cx={cx + persona.headRx + 1} cy={headY + 2} r="4.8" fill={persona.skinShade} />

        {/* Sculpted Oval Head */}
        <ellipse cx={cx} cy={headY} rx={persona.headRx} ry={persona.headRy} fill={`url(#skin3d-${persona.id})`} />

        {/* Hair */}
        <path
          d={`M ${cx - persona.headRx - 1} ${headY - 4}
             C ${cx - persona.headRx - 2} ${headY - persona.headRy - 10}, ${cx + persona.headRx + 2} ${headY - persona.headRy - 10}, ${cx + persona.headRx + 1} ${headY - 4}
             C ${cx + persona.headRx - 4} ${headY - 16}, ${cx - persona.headRx + 4} ${headY - 16}, ${cx - persona.headRx - 1} ${headY - 4} Z`}
          fill={persona.hair}
        />

        {/* Eyes & Smile */}
        <ellipse cx={cx - 7.5} cy={headY - 1} rx="2.2" ry="2.6" fill="#1E293B" />
        <ellipse cx={cx + 7.5} cy={headY - 1} rx="2.2" ry="2.6" fill="#1E293B" />
        <path d={`M ${cx - 5.5} ${headY + 11} Q ${cx} ${headY + 16} ${cx + 5.5} ${headY + 11}`} fill="none" stroke="#9A684C" strokeWidth="2" strokeLinecap="round" />

        {/* Male beard subtle shade */}
        {persona.hasBeard && (
          <path
            d={`M ${cx - 14} ${headY + 10} Q ${cx} ${headY + 28} ${cx + 14} ${headY + 10} Q ${cx + 9} ${headY + 18} ${cx} ${headY + 19} Q ${cx - 9} ${headY + 18} ${cx - 14} ${headY + 10} Z`}
            fill="#2B2420"
            opacity="0.3"
          />
        )}

        {/* Senior subtle glasses */}
        {(persona.hasGlasses || kind === 'glasses') && (
          <g fill={kind === 'glasses' ? colors.primary : 'none'} fillOpacity={kind === 'glasses' ? 0.35 : 0} stroke={kind === 'glasses' ? colors.accent : '#475569'} strokeWidth={kind === 'glasses' ? 2.4 : 1.6}>
            <rect x={cx - 14} y={headY - 6} width="11.5" height="8.5" rx="2.5" />
            <rect x={cx + 2.5} y={headY - 6} width="11.5" height="8.5" rx="2.5" />
            <line x1={cx - 2.5} y1={headY - 2} x2={cx + 2.5} y2={headY - 2} />
          </g>
        )}

        {/* Headphones worn right over head & ears! */}
        {kind === 'headphones' && (
          <g>
            <path
              d={`M ${cx - persona.headRx - 4} ${headY + 2} C ${cx - persona.headRx - 6} ${headY - persona.headRy - 16}, ${cx + persona.headRx + 6} ${headY - persona.headRy - 16}, ${cx + persona.headRx + 4} ${headY + 2}`}
              fill="none"
              stroke={colors.primary}
              strokeWidth="6.5"
              strokeLinecap="round"
            />
            <rect x={cx - persona.headRx - 10} y={headY - 9} width="11" height="22" rx="5.5" fill={colors.primary} stroke={colors.accent} strokeWidth="1.5" />
            <rect x={cx + persona.headRx - 1} y={headY - 9} width="11" height="22" rx="5.5" fill={colors.primary} stroke={colors.accent} strokeWidth="1.5" />
          </g>
        )}

        {/* Earbuds seated cleanly in ears! */}
        {kind === 'earbuds' && (
          <g fill={colors.primary} stroke={colors.secondary} strokeWidth="1">
            <circle cx={cx - persona.headRx - 1} cy={headY + 2} r="3.5" />
            <line x1={cx - persona.headRx - 1} y1={headY + 5} x2={cx - persona.headRx - 2} y2={headY + 12} stroke={colors.primary} strokeWidth="2.4" strokeLinecap="round" />
            <circle cx={cx + persona.headRx + 1} cy={headY + 2} r="3.5" />
            <line x1={cx + persona.headRx + 1} y1={headY + 5} x2={cx + persona.headRx + 2} y2={headY + 12} stroke={colors.primary} strokeWidth="2.4" strokeLinecap="round" />
          </g>
        )}
      </g>
    </svg>
  );
}

export function VirtualTryOnModal({
  open,
  onClose,
  product,
  onAddToCart,
}: {
  open: boolean;
  onClose: () => void;
  product: {
    _id: string;
    title: string;
    brand: string;
    price: number;
    categorySlug: string;
    tags?: string[];
    images: string[];
  };
  onAddToCart: () => void;
}) {
  const kind = useMemo(() => detectTryOnKind(product), [product]);
  const inferredColors = useMemo(() => inferProductColors(product, kind), [product, kind]);

  const [personaId, setPersonaId] = useState<PersonaId>('male');
  const [outfitId, setOutfitId] = useState<OutfitStyleId>('casual');
  const [productColor, setProductColor] = useState(inferredColors.primary);
  const [rotY, setRotY] = useState(0);
  const [rotX, setRotX] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [autoSpin, setAutoSpin] = useState(false);

  const [cameraMode, setCameraMode] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; baseY: number; baseX: number }>({
    active: false,
    startX: 0,
    startY: 0,
    baseY: 0,
    baseX: 0,
  });

  useEffect(() => {
    setProductColor(inferredColors.primary);
  }, [inferredColors.primary]);

  useEffect(() => {
    if (!open || !autoSpin) return;
    const id = window.setInterval(() => {
      setRotY((y) => (y + 2 > 42 ? -42 : y + 2));
    }, 55);
    return () => window.clearInterval(id);
  }, [open, autoSpin]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraMode(false);
  };

  useEffect(() => {
    if (!open) stopCamera();
    return () => stopCamera();
  }, [open]);

  const toggleCamera = async () => {
    if (cameraMode) return stopCamera();
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      streamRef.current = stream;
      setCameraMode(true);
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 60);
    } catch {
      setCameraError('Camera unavailable or permission denied — use the 3D Person Studio below.');
    }
  };

  if (!open) return null;

  const persona = PERSONAS.find((p) => p.id === personaId) || PERSONAS[0];
  const outfit = OUTFIT_STYLES.find((o) => o.id === outfitId) || OUTFIT_STYLES[0];
  const activeColors = { ...inferredColors, primary: productColor };

  const handlePointerDown = (e: React.PointerEvent) => {
    setAutoSpin(false);
    dragRef.current = { active: true, startX: e.clientX, startY: e.clientY, baseY: rotY, baseX: rotX };
  };
  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active) return;
    setRotY(Math.max(-50, Math.min(50, dragRef.current.baseY + (e.clientX - dragRef.current.startX) * 0.35)));
    setRotX(Math.max(-18, Math.min(18, dragRef.current.baseX - (e.clientY - dragRef.current.startY) * 0.2)));
  };
  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <div className="fixed inset-0 z-[90] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-6xl max-h-[94vh] bg-white rounded-3xl overflow-hidden shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-canvas">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl mosaic-gradient text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-extrabold text-ink text-sm sm:text-base truncate">
                3D Virtual Try-On Studio — {product.title}
              </h2>
              <p className="text-[11px] text-slate-500">
                {KIND_LABELS[kind]} • No box overlay — worn/held directly on the 3D person
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button size="sm" variant={cameraMode ? 'danger' : 'outline'} onClick={toggleCamera}>
              {cameraMode ? <CameraOff className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5" />}
              {cameraMode ? 'Exit Camera AR' : 'Live Camera AR'}
            </Button>
            <button onClick={onClose} className="w-9 h-9 rounded-full hover:bg-slate-200/70 flex items-center justify-center text-slate-600">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT: Clean 3D Stage */}
          <div className="lg:col-span-7 bg-gradient-to-br from-slate-100 via-teal-50/40 to-indigo-50/50 p-4 sm:p-6 flex flex-col items-center justify-between relative min-h-[440px] sm:min-h-[540px]">
            {cameraError && (
              <div className="w-full rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800 mb-2">
                {cameraError}
              </div>
            )}

            <div className="w-full flex flex-wrap items-center justify-between gap-2 z-10">
              <Badge variant="ai" className="bg-white/90 backdrop-blur">
                3D View • {persona.label} ({Math.round(rotY)}°)
              </Badge>
              <Badge variant="emerald" className="bg-white/90 backdrop-blur">
                <CheckCircle2 className="w-3 h-3" /> {KIND_LABELS[kind]}
              </Badge>
            </div>

            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="relative flex-1 w-full flex items-center justify-center cursor-grab active:cursor-grabbing my-2 select-none touch-none"
              style={{ perspective: '1100px' }}
            >
              <div className="w-72 h-72 sm:w-96 sm:h-96 rounded-full border border-indigo-200/50 bg-white/40 absolute pointer-events-none" />

              {cameraMode ? (
                <div className="relative w-full max-w-md aspect-[3/4] rounded-3xl overflow-hidden shadow-2xl border-4 border-white bg-slate-900">
                  <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover scale-x-[-1]" />
                  <img
                    src={product.images?.[0]}
                    alt={product.title}
                    className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-44 object-contain drop-shadow-2xl rounded-xl"
                  />
                </div>
              ) : (
                <div
                  className="relative w-[270px] sm:w-[300px] h-[420px] sm:h-[445px] transition-transform duration-100 ease-out"
                  style={{
                    transformStyle: 'preserve-3d',
                    transform: `scale(${zoom}) rotateY(${rotY}deg) rotateX(${rotX}deg)`,
                  }}
                >
                  <RealisticTryOnSVG persona={persona} outfit={outfit} kind={kind} colors={activeColors} />
                </div>
              )}

              {/* Subtle Reference Photo Chip (bottom-left) */}
              {!cameraMode && product.images?.[0] && (
                <div className="hidden sm:flex items-center gap-2 rounded-2xl bg-white/95 border border-slate-200 p-1.5 shadow-card absolute bottom-1 left-0 pointer-events-none">
                  <img src={product.images[0]} alt="" className="w-11 h-11 rounded-xl object-cover" />
                  <div className="pr-2 text-[10px]">
                    <p className="font-bold text-ink flex items-center gap-1"><Eye className="w-3 h-3 text-accent" /> Actual Photo</p>
                    <p className="text-slate-400 truncate max-w-[100px]">{product.brand}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="w-full flex flex-wrap items-center justify-center gap-2 z-10">
              <Button size="sm" variant="outline" className="bg-white" onClick={() => { setAutoSpin(false); setRotY(-32); }}>Left Side</Button>
              <Button size="sm" variant="outline" className="bg-white" onClick={() => { setAutoSpin(false); setRotY(0); setRotX(0); }}>Front</Button>
              <Button size="sm" variant="outline" className="bg-white" onClick={() => { setAutoSpin(false); setRotY(32); }}>Right Side</Button>
              <Button size="sm" variant={autoSpin ? 'ai' : 'outline'} className={!autoSpin ? 'bg-white' : ''} onClick={() => setAutoSpin((v) => !v)}>
                <RotateCw className={cn('w-3.5 h-3.5', autoSpin && 'animate-spin')} /> {autoSpin ? 'Stop Spin' : 'Auto 3D Spin'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => { setAutoSpin(false); setRotY(0); setRotX(0); setZoom(1); }}>
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </Button>
            </div>
          </div>

          {/* RIGHT: Controls */}
          <div className="lg:col-span-5 p-5 sm:p-6 space-y-5 border-t lg:border-t-0 lg:border-l border-slate-200 bg-white">
            {/* 1. Person Selector */}
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-2.5">
                <User className="w-3.5 h-3.5 text-accent" /> 1. Choose Person Model
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {PERSONAS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setPersonaId(p.id)}
                    className={cn(
                      'rounded-2xl border p-2.5 text-left transition',
                      p.id === personaId
                        ? 'border-accent bg-teal-50 ring-2 ring-accent/20 shadow-sm'
                        : 'border-slate-200 hover:border-slate-300 bg-canvas'
                    )}
                  >
                    <p className={cn('text-xs font-bold', p.id === personaId ? 'text-accent-dark' : 'text-ink')}>{p.label}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5 truncate">{p.subtitle}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Product Color Variant Preview */}
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                2. Product Shade Preview
              </p>
              <div className="flex flex-wrap gap-2">
                {['#DC2626', '#18181B', '#0F766E', '#1D4ED8', '#D97706', '#374151', '#E7E5E4'].map((hex) => (
                  <button
                    key={hex}
                    onClick={() => setProductColor(hex)}
                    title={hex}
                    className={cn(
                      'w-8 h-8 rounded-full border-2 transition',
                      productColor === hex ? 'border-ink scale-110 ring-2 ring-accent/30' : 'border-slate-200 hover:scale-105'
                    )}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            {/* 3. Outfit Matcher */}
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                3. Check Outfit Match
              </p>
              <div className="flex flex-wrap gap-1.5">
                {OUTFIT_STYLES.map((o) => (
                  <button
                    key={o.id}
                    onClick={() => setOutfitId(o.id)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition',
                      outfitId === o.id ? 'border-ink bg-ink text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    )}
                  >
                    <span className="w-2.5 h-2.5 rounded-full border border-white/50" style={{ backgroundColor: o.top }} />
                    {o.label}
                  </button>
                ))}
              </div>
              <p className="mt-2.5 text-xs text-slate-600 rounded-xl bg-emerald-50/70 border border-emerald-200 p-2.5">
                <strong className="text-emerald-800">{outfit.score}% Match:</strong> {outfit.matchTip}
              </p>
            </div>

            {/* 4. Zoom Slider */}
            <div className="rounded-2xl border border-slate-200 bg-canvas p-3.5 text-xs">
              <label className="flex items-center gap-3">
                <span className="w-16 text-slate-600 font-semibold flex items-center gap-1"><ZoomIn className="w-3.5 h-3.5 text-accent" /> Zoom</span>
                <input type="range" min={0.75} max={1.35} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="flex-1 accent-indigo-600" />
                <span className="font-mono text-slate-500 w-10 text-right">{Math.round(zoom * 100)}%</span>
              </label>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold">{product.brand}</p>
                <p className="font-mono font-extrabold text-xl text-ink">{formatINR(product.price)}</p>
              </div>
              <Button
                variant="ai"
                size="lg"
                onClick={() => {
                  onAddToCart();
                  onClose();
                }}
              >
                <ShoppingBag className="w-4 h-4" /> Looks Great — Add
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
