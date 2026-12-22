import React from 'react';

/**
 * Ornate 8-point weathered antique bronze compass rose (top-left emblem in reference sheet).
 */
export function BrassCompassRose({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 80 80"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="brassMain" x1="0" y1="0" x2="80" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e5c484" />
          <stop offset="48%" stopColor="#a07a40" />
          <stop offset="100%" stopColor="#583d1c" />
        </linearGradient>
        <linearGradient id="brassDark" x1="80" y1="0" x2="0" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#c9a362" />
          <stop offset="55%" stopColor="#755528" />
          <stop offset="100%" stopColor="#3c2811" />
        </linearGradient>
        <radialGradient id="brassCenter" cx="42%" cy="38%" r="60%">
          <stop offset="0%" stopColor="#f0d498" />
          <stop offset="65%" stopColor="#9c753c" />
          <stop offset="100%" stopColor="#4f3517" />
        </radialGradient>
      </defs>
      {/* Outer ring */}
      <circle cx="40" cy="40" r="24" stroke="#533919" strokeWidth="4" />
      <circle cx="40" cy="40" r="24" stroke="url(#brassMain)" strokeWidth="2.4" />
      <circle cx="40" cy="40" r="19" stroke="#5b3e1b" strokeWidth="1" strokeDasharray="3 2.5" />
      {/* Secondary diagonal points */}
      <polygon points="40,40 20,20 35,32" fill="url(#brassMain)" stroke="#3e2912" strokeWidth="1" />
      <polygon points="40,40 20,20 32,35" fill="url(#brassDark)" stroke="#3e2912" strokeWidth="1" />
      <polygon points="40,40 60,20 48,35" fill="url(#brassMain)" stroke="#3e2912" strokeWidth="1" />
      <polygon points="40,40 60,20 45,32" fill="url(#brassDark)" stroke="#3e2912" strokeWidth="1" />
      <polygon points="40,40 60,60 45,48" fill="url(#brassMain)" stroke="#3e2912" strokeWidth="1" />
      <polygon points="40,40 60,60 48,45" fill="url(#brassDark)" stroke="#3e2912" strokeWidth="1" />
      <polygon points="40,40 20,60 32,45" fill="url(#brassMain)" stroke="#3e2912" strokeWidth="1" />
      <polygon points="40,40 20,60 35,48" fill="url(#brassDark)" stroke="#3e2912" strokeWidth="1" />
      {/* Primary cardinal points */}
      <polygon points="40,5 46,34 40,40" fill="url(#brassMain)" stroke="#3c2711" strokeWidth="1.1" />
      <polygon points="40,5 34,34 40,40" fill="url(#brassDark)" stroke="#3c2711" strokeWidth="1.1" />
      <polygon points="75,40 46,46 40,40" fill="url(#brassMain)" stroke="#3c2711" strokeWidth="1.1" />
      <polygon points="75,40 46,34 40,40" fill="url(#brassDark)" stroke="#3c2711" strokeWidth="1.1" />
      <polygon points="40,75 34,46 40,40" fill="url(#brassMain)" stroke="#3c2711" strokeWidth="1.1" />
      <polygon points="40,75 46,46 40,40" fill="url(#brassDark)" stroke="#3c2711" strokeWidth="1.1" />
      <polygon points="5,40 34,34 40,40" fill="url(#brassMain)" stroke="#3c2711" strokeWidth="1.1" />
      <polygon points="5,40 34,46 40,40" fill="url(#brassDark)" stroke="#3c2711" strokeWidth="1.1" />
      {/* Center medallion & rivets */}
      <circle cx="40" cy="40" r="9.5" fill="url(#brassCenter)" stroke="#3b2610" strokeWidth="1.4" />
      <circle cx="40" cy="40" r="5" fill="#704f24" stroke="#e4c280" strokeWidth="0.9" />
      <circle cx="40" cy="40" r="1.8" fill="#f2d69c" />
    </svg>
  );
}

/**
 * Minimalist sepia ink N / E / S / W compass rose (bottom-right kit motif).
 */
export function InkCompassRose({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} fill="none" aria-hidden="true">
      <circle cx="40" cy="40" r="22" stroke="#6d5030" strokeWidth="1.1" opacity="0.7" />
      <circle cx="40" cy="40" r="18" stroke="#6d5030" strokeWidth="0.7" opacity="0.55" />
      <polygon points="40,14 44,36 40,40" fill="#5e4226" />
      <polygon points="40,14 36,36 40,40" fill="none" stroke="#5e4226" strokeWidth="0.9" />
      <polygon points="40,66 36,44 40,40" fill="#5e4226" />
      <polygon points="40,66 44,44 40,40" fill="none" stroke="#5e4226" strokeWidth="0.9" />
      <polygon points="66,40 44,44 40,40" fill="#5e4226" />
      <polygon points="66,40 44,36 40,40" fill="none" stroke="#5e4226" strokeWidth="0.9" />
      <polygon points="14,40 36,36 40,40" fill="#5e4226" />
      <polygon points="14,40 36,44 40,40" fill="none" stroke="#5e4226" strokeWidth="0.9" />
      <polygon points="24,24 38,36 40,40 36,38" fill="#7c5a37" opacity="0.75" />
      <polygon points="56,24 44,38 40,40 42,36" fill="#7c5a37" opacity="0.75" />
      <polygon points="56,56 42,44 40,40 44,42" fill="#7c5a37" opacity="0.75" />
      <polygon points="24,56 36,42 40,40 38,44" fill="#7c5a37" opacity="0.75" />
      <circle cx="40" cy="40" r="3.4" fill="#e9d8b3" stroke="#5a3f22" strokeWidth="1" />
      <text x="40" y="10" textAnchor="middle" fill="#4f361e" fontSize="8" fontFamily="serif" fontWeight="700">N</text>
      <text x="40" y="76" textAnchor="middle" fill="#4f361e" fontSize="8" fontFamily="serif" fontWeight="700">S</text>
      <text x="74" y="42.8" textAnchor="middle" fill="#4f361e" fontSize="8" fontFamily="serif" fontWeight="700">E</text>
      <text x="6" y="42.8" textAnchor="middle" fill="#4f361e" fontSize="8" fontFamily="serif" fontWeight="700">W</text>
    </svg>
  );
}

/**
 * Embossed crimson wax seal stamp (matching input banner & kit sheet).
 */
export function CrimsonWaxSeal({
  className = 'w-7 h-7',
  glyph = '✦',
}: {
  className?: string;
  glyph?: string;
}) {
  return (
    <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="waxSealGrad" cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#b83c2e" />
          <stop offset="52%" stopColor="#8b241b" />
          <stop offset="100%" stopColor="#4f120d" />
        </radialGradient>
      </defs>
      {/* Organic scalloped melted wax rim */}
      <path
        d="M20 2.5 C24.5 2, 28 3.6, 31 6.2 C34.5 8.8, 37.2 12.6, 37.4 17 C38 22, 36.4 26.8, 33.4 30.8 C30.4 34.4, 25.4 37.5, 20 37.6 C14.6 37.4, 10 34.6, 6.8 31 C3.8 27.2, 2 22.5, 2.5 17.5 C3 12.6, 5.4 8.6, 9 5.8 C12.2 3.3, 15.8 2.8, 20 2.5 Z"
        fill="url(#waxSealGrad)"
        stroke="#430e09"
        strokeWidth="1.2"
      />
      <circle cx="20" cy="20" r="12.5" stroke="#5b150f" strokeWidth="1.6" fill="none" />
      <circle cx="20" cy="20" r="11.2" stroke="rgba(255, 198, 178, 0.25)" strokeWidth="0.8" fill="none" />
      <text
        x="20"
        y="24"
        textAnchor="middle"
        fill="#f2cfc1"
        opacity="0.72"
        fontSize="11"
        fontFamily="serif"
        fontWeight="700"
      >
        {glyph}
      </text>
    </svg>
  );
}

/**
 * Circular postmark stamp lines paired with wax seal on parchment banners.
 */
export function PostmarkSealStamp({ className = 'h-7 w-24' }: { className?: string }) {
  return (
    <svg viewBox="0 0 110 36" className={className} fill="none" aria-hidden="true">
      <path d="M2 12 Q12 9 22 12 T42 12 T58 12" stroke="#6f5233" strokeWidth="0.9" opacity="0.45" />
      <path d="M4 18 Q14 15 24 18 T44 18 T60 18" stroke="#6f5233" strokeWidth="0.9" opacity="0.45" />
      <path d="M2 24 Q12 21 22 24 T42 24 T58 24" stroke="#6f5233" strokeWidth="0.9" opacity="0.45" />
      <circle cx="64" cy="18" r="13" stroke="#6f5233" strokeWidth="1" opacity="0.48" />
      <circle cx="64" cy="18" r="9" stroke="#6f5233" strokeWidth="0.7" opacity="0.38" />
      <path d="M64 11 V25 M57 18 H71" stroke="#6f5233" strokeWidth="0.7" opacity="0.35" />
    </svg>
  );
}

/**
 * Ornate antique bronze corner brackets with round rivets.
 */
export function BrassCornerClasps({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const dim = size === 'sm' ? 'w-3.5 h-3.5' : size === 'lg' ? 'w-7 h-7' : 'w-5 h-5';
  const offset = size === 'sm' ? 'top-0 left-0' : '-top-[1px] -left-[1px]';
  const pos =
    size === 'sm'
      ? [
          'top-0 left-0',
          'top-0 right-0 -scale-x-100',
          'bottom-0 left-0 -scale-y-100',
          'bottom-0 right-0 -scale-x-100 -scale-y-100',
        ]
      : [
          '-top-[1px] -left-[1px]',
          '-top-[1px] -right-[1px] -scale-x-100',
          '-bottom-[1px] -left-[1px] -scale-y-100',
          '-bottom-[1px] -right-[1px] -scale-x-100 -scale-y-100',
        ];
  void offset;
  return (
    <>
      {pos.map((cls, i) => (
        <svg
          key={i}
          viewBox="0 0 28 28"
          className={`pointer-events-none absolute z-10 ${dim} ${cls}`}
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M1 22 V6 C1 3 3 1 6 1 H22 L20 5.5 H8.5 C6.8 5.5 5.5 6.8 5.5 8.5 V20 L1 22 Z"
            fill="url(#cornerBrassGrad)"
            stroke="#362210"
            strokeWidth="1.2"
          />
          <circle cx="8" cy="8" r="2.2" fill="#d8b574" stroke="#3c2612" strokeWidth="0.9" />
          <defs>
            <linearGradient id="cornerBrassGrad" x1="0" y1="0" x2="22" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#dcb876" />
              <stop offset="55%" stopColor="#9d763e" />
              <stop offset="100%" stopColor="#583c1b" />
            </linearGradient>
          </defs>
        </svg>
      ))}
    </>
  );
}

/**
 * Vintage sepia ink engraving of the abandoned factory map card.
 */
export function VintageFactorySketch({ className = 'w-14 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 76 56" className={className} fill="none" aria-hidden="true">
      {/* Smoke wisps */}
      <path
        d="M52 10 C50 6, 56 4, 62 6 C66 4, 71 7, 68 10"
        stroke="#4f3721"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.72"
      />
      <path
        d="M55 13 C54 11, 59 9, 63 11"
        stroke="#4f3721"
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.58"
      />
      {/* Tall chimney */}
      <path d="M47 46 L49 15 H55 L57 46 Z" fill="#c9ab78" stroke="#3b2615" strokeWidth="1.5" />
      <path d="M48.5 22 H55.5 M48.2 30 H55.8" stroke="#3b2615" strokeWidth="1" opacity="0.75" />
      <rect x="48" y="14" width="8" height="2.4" fill="#6f4f2d" stroke="#3b2615" strokeWidth="1" />
      {/* Sawtooth main hall */}
      <path
        d="M8 46 V29 L20 22 V29 L32 22 V29 L44 22 V46 Z"
        fill="#dfca9e"
        stroke="#3b2615"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Cross-hatched shading */}
      <path d="M10 34 H43 M10 40 H43" stroke="#7d5e3a" strokeWidth="0.6" opacity="0.45" />
      {/* Arched / industrial windows */}
      <rect x="13" y="34" width="5" height="6.5" fill="#4c341d" stroke="#2c1c0f" strokeWidth="0.8" />
      <rect x="23" y="34" width="5" height="6.5" fill="#4c341d" stroke="#2c1c0f" strokeWidth="0.8" />
      <rect x="33" y="34" width="5" height="6.5" fill="#4c341d" stroke="#2c1c0f" strokeWidth="0.8" />
      {/* Ground line */}
      <path d="M4 47 H70" stroke="#3b2615" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M10 50 H62" stroke="#6c4d2c" strokeWidth="0.8" strokeDasharray="5 3" opacity="0.65" />
    </svg>
  );
}

/**
 * Vintage sepia ink engraving of the ancient village manor house map card.
 */
export function VintageManorSketch({ className = 'w-14 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 76 56" className={className} fill="none" aria-hidden="true">
      {/* Side gables */}
      <path d="M14 46 V27 H62 V46 Z" fill="#dfc99c" stroke="#3b2615" strokeWidth="1.5" />
      <path d="M10 27 L24 20 H52 L66 27 Z" fill="#705130" stroke="#3b2615" strokeWidth="1.4" strokeLinejoin="round" />
      {/* Central tall gable */}
      <path d="M26 46 V22 L38 11 L50 22 V46 Z" fill="#e9d6ad" stroke="#3b2615" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M23 23 L38 9 L53 23" stroke="#3b2615" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {/* Attic round window & shuttered windows */}
      <circle cx="38" cy="21" r="2.8" fill="#4c341d" stroke="#2c1c0f" strokeWidth="0.9" />
      <rect x="30" y="27" width="4.5" height="6" fill="#4c341d" />
      <rect x="41.5" y="27" width="4.5" height="6" fill="#4c341d" />
      <rect x="18" y="31" width="4.5" height="6" fill="#4c341d" />
      <rect x="53.5" y="31" width="4.5" height="6" fill="#4c341d" />
      {/* Porch pillars & door */}
      <path d="M31 46 V37 H45 V46" fill="#c7a772" stroke="#3b2615" strokeWidth="1.2" />
      <rect x="35.5" y="38.5" width="5" height="7.5" fill="#4c341d" />
      <path d="M12 46 H64 M28 49 H48" stroke="#3b2615" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Diagonal corner cord & wax seal medallion shown on active map card.
 */
export function ActiveCardCornerSeal({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <path d="M16 64 L64 16" stroke="#6f4d28" strokeWidth="2" opacity="0.55" />
      <path d="M26 64 L64 26" stroke="#8b6233" strokeWidth="1" opacity="0.4" />
      <circle cx="44" cy="44" r="9.5" fill="#8e6530" stroke="#422911" strokeWidth="1.4" />
      <circle cx="44" cy="44" r="6.2" fill="#cfa766" stroke="#533617" strokeWidth="0.9" />
      <path d="M44 39.5 L45.5 43 L49 44 L45.5 45 L44 48.5 L42.5 45 L39 44 L42.5 43 Z" fill="#4f3315" />
    </svg>
  );
}

/**
 * Shared medieval dialog close X button helper class export for consistency.
 */
export const MEDIEVAL_CLOSE_BTN_CLASS =
  'medieval-icon-btn w-8 h-8 rounded-[4px] flex items-center justify-center shrink-0 cursor-pointer';
