import {
  Flame,
  Layers,
  ScanEye,
  SmilePlus,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { GameId } from '@yilbasi/shared';

interface GameVisualMeta {
  accent: string;
  accentSoft: string;
  tagline: string;
  formatLabel: string;
}

export const STAGE_GAME_THEME: Record<GameId, GameVisualMeta> = {
  'manifest-arena': {
    accent: '#C91868',
    accentSoft: 'rgba(201, 24, 104, 0.11)',
    tagline: 'Hız ve Pop Kültür Düellosu',
    formatLabel: '4 Şıklı Arena',
  },
  'who-manifested': {
    accent: '#9F1254',
    accentSoft: 'rgba(159, 18, 84, 0.1)',
    tagline: 'Anonim Dilekler & Gizem Avı',
    formatLabel: 'Gizli Tahmin',
  },
  'common-mind': {
    accent: '#4F6603',
    accentSoft: 'rgba(197, 223, 58, 0.28)',
    tagline: 'Kalabalıkla Aynı Frekansı Yakala',
    formatLabel: 'Çoğunluk Oyunu',
  },
  'emoji-cipher': {
    accent: '#0C7A4D',
    accentSoft: 'rgba(12, 122, 77, 0.12)',
    tagline: 'En Fazla 5 Emojiyle Şifre Çöz',
    formatLabel: 'Görsel Şifre',
  },
  'who-among-us': {
    accent: '#9A4D00',
    accentSoft: 'rgba(245, 196, 61, 0.24)',
    tagline: 'Canlı Grup Oylaması & İtiraf',
    formatLabel: 'Sahne Oylaması',
  },
  'midnight-panic': {
    accent: '#C81E3D',
    accentSoft: 'rgba(200, 30, 61, 0.12)',
    tagline: 'Sıcak Patates Kelime Refleksi',
    formatLabel: 'Geri Sayım Bombası',
  },
};

export function GameIcon({
  gameId,
  className = 'h-6 w-6',
  style,
}: {
  gameId: GameId;
  className?: string;
  style?: React.CSSProperties;
}) {
  switch (gameId) {
    case 'manifest-arena':
      return <Zap className={className} style={style} strokeWidth={2} aria-hidden="true" />;
    case 'who-manifested':
      return <Sparkles className={className} style={style} strokeWidth={2} aria-hidden="true" />;
    case 'common-mind':
      return <Layers className={className} style={style} strokeWidth={2} aria-hidden="true" />;
    case 'emoji-cipher':
      return <SmilePlus className={className} style={style} strokeWidth={2} aria-hidden="true" />;
    case 'who-among-us':
      return <ScanEye className={className} style={style} strokeWidth={2} aria-hidden="true" />;
    case 'midnight-panic':
      return <Flame className={className} style={style} strokeWidth={2} aria-hidden="true" />;
  }
}
