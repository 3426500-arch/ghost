import type { GhostType, ItemType } from '../shared/types';

export const ITEM_META: Record<ItemType, { name: string; clue: string; accent: string }> = {
  speed: { name: '疾風符', clue: '加速 6 秒', accent: '#fbbf24' },
  stealth: { name: '隱匿符', clue: '隱身靜音 7 秒', accent: '#38bdf8' },
  flash: { name: '鎮魂閃光', clue: '定身周圍鬼 4 秒', accent: '#c084fc' },
  decoy: { name: '誘餌銅鈴', clue: '聲波引誘鬼 A 8 秒', accent: '#34d399' },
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
};

export function TitleEmblemSvg() {
  return (
    <svg
      viewBox="0 0 440 96"
      className="w-full max-w-[440px] h-auto"
      role="img"
      aria-label="幽冥迴廊 3D 鬼抓人"
    >
      {/* Torii / Sanctuary Gate Silhouette Crest */}
      <g stroke="#e5a446" strokeWidth="1.6" fill="none" opacity="0.85">
        <path d="M12 20 L62 20 M18 28 L56 28 M24 20 L24 72 M50 20 L50 72" />
        <path d="M16 14 Q37 22 58 14" strokeWidth="2.2" />
        <circle cx="37" cy="46" r="7" fill="#e5a446" fillOpacity="0.18" />
        <path d="M37 35 L37 42 M37 50 L37 64" />
      </g>
      <text
        x="76"
        y="50"
        fill="#f5efe2"
        fontSize="40"
        fontWeight="900"
        fontFamily="'Noto Serif TC', Georgia, serif"
        letterSpacing="4"
      >
        幽冥迴廊
      </text>
      <line x1="78" y1="62" x2="424" y2="62" stroke="#e5a446" strokeOpacity="0.4" strokeWidth="1" />
      <text
        x="78"
        y="80"
        fill="#c7bda8"
        fontSize="13"
        fontWeight="500"
        fontFamily="'Plus Jakarta Sans', 'Noto Sans TC', sans-serif"
        letterSpacing="2"
      >
        PHANTOM CORRIDOR · 3D 多人鬼抓人
      </text>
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
