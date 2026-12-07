import {
  Crown,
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
    accentSoft: '#FCE6F0',
    tagline: 'Hız ve Pop Kültür Düellosu',
    formatLabel: '4 Şıklı Arena',
  },
  'manifest-quiz': {
    accent: '#4F6603',
    accentSoft: '#EFF7C9',
    tagline: 'Gerçek Manifam Testi • 2026 Güncel',
    formatLabel: '25 Güncel Soru • 2026',
  },
  'who-manifested': {
    accent: '#9F1254',
    accentSoft: '#FAE4EE',
    tagline: 'Anonim Dilekler & Gizem Avı',
    formatLabel: 'Gizli Tahmin',
  },
  'common-mind': {
    accent: '#4F6603',
    accentSoft: '#EFF7C9',
    tagline: 'Kalabalıkla Aynı Frekansı Yakala',
    formatLabel: 'Çoğunluk Oyunu',
  },
  'emoji-cipher': {
    accent: '#0C7A4D',
    accentSoft: '#E2F7EE',
    tagline: 'En Fazla 5 Emojiyle Şifre Çöz',
    formatLabel: 'Görsel Şifre',
  },
  'who-among-us': {
    accent: '#9A4D00',
    accentSoft: '#FFF3D4',
    tagline: 'Canlı Grup Oylaması & İtiraf',
    formatLabel: 'Sahne Oylaması',
  },
  'midnight-panic': {
    accent: '#C81E3D',
    accentSoft: '#FCE6EA',
    tagline: 'Sıcak Patates Kelime Refleksi',
    formatLabel: 'Geri Sayım Bombası',
  },
};

export function GameIcon({
  gameId,
  className = 'h-5 w-5',
  style,
}: {
  gameId: GameId;
  className?: string;
  style?: React.CSSProperties;
}) {
  switch (gameId) {
    case 'manifest-arena':
      return <Zap className={className} style={style} strokeWidth={2.1} aria-hidden="true" />;
    case 'manifest-quiz':
      return <Crown className={className} style={style} strokeWidth={2.1} aria-hidden="true" />;
    case 'who-manifested':
      return <Sparkles className={className} style={style} strokeWidth={2.1} aria-hidden="true" />;
    case 'common-mind':
      return <Layers className={className} style={style} strokeWidth={2.1} aria-hidden="true" />;
    case 'emoji-cipher':
      return <SmilePlus className={className} style={style} strokeWidth={2.1} aria-hidden="true" />;
    case 'who-among-us':
      return <ScanEye className={className} style={style} strokeWidth={2.1} aria-hidden="true" />;
    case 'midnight-panic':
      return <Flame className={className} style={style} strokeWidth={2.1} aria-hidden="true" />;
  }
}
