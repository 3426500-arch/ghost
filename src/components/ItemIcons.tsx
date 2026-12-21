import type { GhostType, ItemType } from '../shared/types';

export const ITEM_META: Record<
  ItemType,
  { name: string; clue: string; category: string; accent: string; isSabotage?: boolean }
> = {
  speed: { name: '疾風符', clue: '加速 6 秒 +40%體力', category: '增益', accent: '#fbbf24' },
  stealth: { name: '隱匿符', clue: '隱身靜音 7 秒 · 解咒', category: '潛行', accent: '#38bdf8' },
  flash: { name: '鎮魂閃光', clue: '震懾周圍鬼 4 秒', category: '反制', accent: '#c084fc' },
  decoy: { name: '誘餌銅鈴', clue: '聲波引誘鬼 A 8 秒', category: '干擾', accent: '#34d399' },
  curse_bell: {
    name: '嫁禍陰鈴',
    clue: '使最近隊友發聲 7 秒',
    category: '陷害',
    accent: '#f43f5e',
    isSabotage: true,
  },
  swap_talisman: {
    name: '移形換位符',
    clue: '與最近隊友互換位置',
    category: '陷害',
    accent: '#22d3ee',
    isSabotage: true,
  },
  snare_trap: {
    name: '縛足鬼陣',
    clue: '踩中者緩速尖嘯 4.5s',
    category: '陷阱',
    accent: '#fb923c',
    isSabotage: true,
  },
  mist_bomb: {
    name: '迷魂瘴氣彈',
    clue: '致盲他人 · 遮蔽鬼 B',
    category: '陷害',
    accent: '#a855f7',
    isSabotage: true,
  },
};

export const GHOST_META: Record<
  GhostType,
  { name: string; tag: string; desc: string; accent: string }
> = {
  A: {
    name: '鬼 A · 聽音鬼',
    tag: '聲波追蹤',
    desc: '聽到腳步聲才移動，每 5 秒偵測並追蹤最近的移動玩家。蹲行或靜止可躲避。',
    accent: '#a78bfa',
  },
  B: {
    name: '鬼 B · 凝視鬼',
    tag: '視野追擊',
    desc: '隨機遊蕩，看見玩家即追擊；必須脫離視野滿 3 秒才會停止追捕。',
    accent: '#f43f5e',
  },
  C: {
    name: '鬼 C · 穿牆狂暴鬼',
    tag: '穿牆／狂暴',
    desc: '平時慢速穿牆且無法抓人；每 10 秒判定狂暴：不可穿牆、高速鎖定最近玩家不換目標。',
    accent: '#2dd4bf',
  },
  P: {
    name: '異度遊魂',
    tag: '玩家專屬 · 無特殊能力',
    desc: '玩家扮演的第四種獨立遊魂，無穿牆、狂暴等任何特殊能力，亦無法看見惡念缺口；以標準移速搜捕調查員，可被拍照攝取殘念。',
    accent: '#cbd5e1',
  },
};

export function TitleEmblemSvg() {
  return (
    <svg
      viewBox="0 0 470 132"
      className="w-full max-w-[470px] h-auto overflow-visible"
      role="img"
      aria-label="尋跡異度 — 古鐘初響人何在？殘火杳冥我去來"
    >
      <defs>
        <filter id="eerie-ink-erode" x="-8%" y="-12%" width="116%" height="128%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.065 0.14"
            numOctaves="2"
            seed="7"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="2.1"
            xChannelSelector="R"
            yChannelSelector="G"
            result="distorted"
          />
          <feDropShadow
            dx="0"
            dy="2"
            stdDeviation="3.2"
            floodColor="#5e0c14"
            floodOpacity="0.92"
          />
        </filter>
        <filter id="subtitle-mist" x="-6%" y="-20%" width="112%" height="150%">
          <feDropShadow
            dx="0"
            dy="1"
            stdDeviation="2.6"
            floodColor="#000000"
            floodOpacity="0.95"
          />
        </filter>
        <linearGradient id="boneAshGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#efe6d5" />
          <stop offset="56%" stopColor="#cfc1a8" />
          <stop offset="100%" stopColor="#7a4c44" />
        </linearGradient>
        <linearGradient id="bloodDivider" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#7f1d1d" stopOpacity="0.95" />
          <stop offset="45%" stopColor="#d4b895" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#7f1d1d" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="sealAura" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#88131d" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#140407" stopOpacity="0.92" />
        </radialGradient>
      </defs>

      {/* Left Weathered Crimson Funeral Seal & Cracked Bell Crest */}
      <g transform="translate(8, 12)">
        <path
          d="M6 8 L50 5 L53 68 L30 82 L4 66 Z"
          fill="url(#sealAura)"
          stroke="#9e2a2f"
          strokeWidth="1.6"
          strokeOpacity="0.88"
        />
        <path
          d="M11 13 L45 11 L47 62 L29 73 L10 61 Z"
          fill="none"
          stroke="#e3c8a4"
          strokeOpacity="0.32"
          strokeWidth="0.9"
          strokeDasharray="4 2.5"
        />
        {/* Hanging bell silhouette with hairline crack */}
        <path
          d="M28 19 C21 19 18 28 17 41 L13 51 L43 51 L39 41 C38 28 35 19 28 19 Z"
          fill="#1b0d0e"
          stroke="#c99e67"
          strokeWidth="1.4"
        />
        <path
          d="M27 24 L25 32 L30 38 L27 48"
          stroke="#e11d48"
          strokeWidth="1.4"
          fill="none"
          strokeLinecap="round"
        />
        <circle cx="28" cy="54" r="2.6" fill="#d97706" />
        {/* Faint dripping blood thread */}
        <path
          d="M28 73 L28 91"
          stroke="#88131d"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.72"
        />
        <circle cx="28" cy="94" r="1.8" fill="#9f1239" opacity="0.8" />
      </g>

      {/* Main Title: Unified Antique Woodblock Horror Serif */}
      <text
        x="76"
        y="71"
        fill="url(#boneAshGrad)"
        fontSize="60"
        fontWeight="900"
        fontFamily="'Noto Serif TC', Georgia, serif"
        letterSpacing="12"
        filter="url(#eerie-ink-erode)"
      >
        尋跡異度
      </text>

      {/* Hairline Fracture & Blood Drip Divider */}
      <line x1="78" y1="88" x2="452" y2="88" stroke="url(#bloodDivider)" strokeWidth="1.6" />
      <path d="M138 88 L138 97 M294 88 L294 94 M388 88 L388 92" stroke="#7f1d1d" strokeWidth="1.3" strokeLinecap="round" opacity="0.75" />

      {/* Haunting Subtitle (Unified Noto Serif TC) */}
      <text
        x="80"
        y="115"
        fill="#d6c5ad"
        fontSize="17"
        fontWeight="600"
        fontFamily="'Noto Serif TC', Georgia, serif"
        letterSpacing="3.6"
        filter="url(#subtitle-mist)"
        opacity="0.94"
      >
        古鐘初響人何在？殘火杳冥我去來
      </text>
    </svg>
  );
}

/** Richly shaded weathered spirit-lantern emblem for 單人模擬 */
export function SoloLanternIcon({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="soloFlameCore" cx="50%" cy="54%" r="50%">
          <stop offset="0%" stopColor="#fff3d1" />
          <stop offset="42%" stopColor="#f59e0b" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#7c2d12" stopOpacity="0.1" />
        </radialGradient>
        <linearGradient id="soloPaperBody" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4c3120" />
          <stop offset="50%" stopColor="#26140c" />
          <stop offset="100%" stopColor="#120906" />
        </linearGradient>
      </defs>
      {/* Ambient halo */}
      <circle cx="18" cy="19" r="13" fill="url(#soloFlameCore)" opacity="0.5" />
      {/* Iron hanger & curved eave */}
      <path d="M18 2v4.5" stroke="#8a7456" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M10.5 11 Q18 5.2 25.5 11 Z" fill="#231c18" stroke="#c89e5a" strokeWidth="1.2" />
      {/* Shaded octagonal lantern body */}
      <path
        d="M11.5 11.4 H24.5 L26.4 19 L24.5 26.2 H11.5 L9.6 19 Z"
        fill="url(#soloPaperBody)"
        stroke="#b58344"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      {/* Tattered inner flame glow */}
      <ellipse cx="18" cy="19" rx="5.2" ry="6.2" fill="url(#soloFlameCore)" opacity="0.88" />
      <path
        d="M18 13.6 C20.4 16.5 20.8 19.2 19.7 21.1 C19.1 22.1 18.5 22.5 18 22.5 C17.5 22.5 16.9 22.1 16.3 21.1 C15.2 19.2 15.6 16.5 18 13.6 Z"
        fill="#fde68a"
      />
      {/* Iron cage ribs & blood crack */}
      <path d="M14.2 11.5 L13.4 26 M21.8 11.5 L22.6 26" stroke="#26140c" strokeWidth="1.15" />
      <path d="M10.2 17 L13.8 19.6 L12.4 23" stroke="#991b1b" strokeWidth="0.95" opacity="0.85" />
      {/* Base cap & ragged paper talisman */}
      <rect x="11.2" y="25.8" width="13.6" height="2.6" rx="0.8" fill="#1e1511" stroke="#8a7456" strokeWidth="1" />
      <path d="M16.5 28.4 L19.5 28.4 L19.1 34 L18 32.8 L16.9 34 Z" fill="#a88c6d" opacity="0.85" />
      <path d="M18 29.4 L18 32.2" stroke="#7f1d1d" strokeWidth="1" />
    </svg>
  );
}

/** Twin cracked funeral/opera masks bound by a crimson spirit cord for 多人模擬 */
export function MultiMasksIcon({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="multiAura" cx="55%" cy="48%" r="55%">
          <stop offset="0%" stopColor="#9f1239" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#12060a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="maskBone" x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#e5d6be" />
          <stop offset="65%" stopColor="#b09e84" />
          <stop offset="100%" stopColor="#5e4c41" />
        </linearGradient>
        <linearGradient id="maskShadow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4c202a" />
          <stop offset="100%" stopColor="#17090e" />
        </linearGradient>
      </defs>
      <circle cx="19" cy="18" r="14" fill="url(#multiAura)" />
      {/* Back crying spirit mask */}
      <path
        d="M21 7.2 C25.6 7.2 28.8 11 28.8 16 C28.8 21.4 25.4 25.8 21 25.8 C18.8 25.8 17 24.8 15.8 23.2 L16.2 9.4 C17.6 8 19.2 7.2 21 7.2 Z"
        fill="url(#maskShadow)"
        stroke="#9f1239"
        strokeWidth="1.25"
      />
      <ellipse cx="23.5" cy="15.2" rx="2.1" ry="1.3" fill="#090306" />
      <path d="M23.6 16.5 L23.4 22.8" stroke="#be123c" strokeWidth="1.3" strokeLinecap="round" opacity="0.85" />
      <path d="M20.5 21.2 C22 20.1 24 20.1 25.4 21.2" stroke="#fda4af" strokeWidth="1.1" strokeLinecap="round" />

      {/* Front cracked porcelain survivor mask */}
      <path
        d="M14.2 8.4 C18.9 8.4 21.8 12.1 21.8 17.2 C21.8 22.5 18.6 26.8 14.2 26.8 C9.8 26.8 6.6 22.5 6.6 17.2 C6.6 12.1 9.5 8.4 14.2 8.4 Z"
        fill="url(#maskBone)"
        stroke="#3b271c"
        strokeWidth="1.2"
      />
      {/* Forehead crimson talisman mark */}
      <path d="M14.2 10.6 V14.2 M12.2 12 H16.2" stroke="#88131d" strokeWidth="1.35" strokeLinecap="round" />
      {/* Hollow dark eye sockets */}
      <ellipse cx="10.8" cy="16.8" rx="2" ry="1.5" fill="#12090a" transform="rotate(-10 10.8 16.8)" />
      <ellipse cx="17.6" cy="16.8" rx="2" ry="1.5" fill="#12090a" transform="rotate(10 17.6 16.8)" />
      {/* Cracks & blood tear */}
      <path d="M17.8 18.3 L18.9 21.2 L17.4 24.4" stroke="#7f1d1d" strokeWidth="1.05" strokeLinecap="round" />
      <path d="M11.6 22.2 H16.8" stroke="#2c1714" strokeWidth="1.4" strokeLinecap="round" />
      {/* Linking frayed crimson ritual thread */}
      <path
        d="M9.5 26.8 C13 31.8 23 31.8 26.5 25.4"
        stroke="#be123c"
        strokeWidth="1.45"
        strokeDasharray="2.5 1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function LifeHeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true">
      <path
        d="M12 21.2l-1.45-1.32C5.4 15.2 2 12.1 2 8.3 2 5.2 4.42 2.8 7.5 2.8c1.74 0 3.41.81 4.5 2.09A6.01 6.01 0 0 1 16.5 2.8C19.58 2.8 22 5.2 22 8.3c0 3.8-3.4 6.9-8.55 11.58L12 21.2z"
        fill={filled ? '#e05263' : 'rgba(20, 26, 36, 0.72)'}
        stroke={filled ? '#fecdd3' : 'rgba(214, 198, 174, 0.35)'}
        strokeWidth="1.8"
      />
      {filled && (
        <path
          d="M7.2 6.4c-.9.4-1.5 1.2-1.6 2.2"
          stroke="#fff1f2"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
          opacity="0.7"
        />
      )}
    </svg>
  );
}

export function ItemSvgIcon({ type, className = 'w-6 h-6' }: { type: ItemType; className?: string }) {
  if (type === 'speed') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          d="M13 2L4 14h6l-1 8 11-13h-6l-1-7z"
          fill="#fbbf24"
          stroke="#271b08"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (type === 'stealth') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          d="M12 3a9 9 0 0 0-8 13.1c2.2 1.2 5 1.9 8 1.9s5.8-.7 8-1.9A9 9 0 0 0 12 3z"
          fill="#0c2638"
          stroke="#38bdf8"
          strokeWidth="1.7"
        />
        <circle cx="12" cy="11" r="3.2" fill="#38bdf8" />
        <path d="M5 19l14-14" stroke="#bae6fd" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'flash') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <polygon
          points="12,2 14.8,9.2 22,12 14.8,14.8 12,22 9.2,14.8 2,12 9.2,9.2"
          fill="#c084fc"
          stroke="#1f1030"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="12" r="2.6" fill="#f5d0fe" />
      </svg>
    );
  }
  if (type === 'decoy') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          d="M12 3a5.5 5.5 0 0 0-5.5 5.5v4.3L4.8 16h14.4l-1.7-3.2V8.5A5.5 5.5 0 0 0 12 3z"
          fill="#34d399"
          stroke="#0a241b"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="18.6" r="2" fill="#a7f3d0" />
      </svg>
    );
  }
  if (type === 'curse_bell') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          d="M12 3a5.2 5.2 0 0 0-5.2 5.2v4.1L5 15.8h14l-1.8-3.5V8.2A5.2 5.2 0 0 0 12 3z"
          fill="#f43f5e"
          stroke="#3b0712"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M4 7c-1.2 1.8-1.2 4.2 0 6M20 7c1.2 1.8 1.2 4.2 0 6" stroke="#fda4af" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        <circle cx="12" cy="18.8" r="1.9" fill="#fecdd3" />
      </svg>
    );
  }
  if (type === 'swap_talisman') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          d="M7 7h11l-3-3M17 17H6l3 3"
          stroke="#22d3ee"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <rect x="9.5" y="9.5" width="5" height="5" rx="1" fill="#a5f3fc" />
      </svg>
    );
  }
  if (type === 'snare_trap') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="7.5" fill="none" stroke="#fb923c" strokeWidth="1.8" strokeDasharray="3 2" />
        <polygon points="12,4 14,9 12,11 10,9" fill="#fed7aa" />
        <polygon points="12,20 14,15 12,13 10,15" fill="#fed7aa" />
        <polygon points="4,12 9,10 11,12 9,14" fill="#fb923c" />
        <polygon points="20,12 15,10 13,12 15,14" fill="#fb923c" />
      </svg>
    );
  }
  // mist_bomb
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="9.5" y="3" width="5" height="3.2" rx="1" fill="#e9d5ff" />
      <circle cx="12" cy="13.5" r="7" fill="#a855f7" stroke="#2e1065" strokeWidth="1.5" />
      <path d="M8.5 13c1.2-1.5 2.5-1.5 3.5 0s2.3 1.5 3.5 0" stroke="#f3e8ff" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}
