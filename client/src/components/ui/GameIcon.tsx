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
    accent: '#F4C95D',
    accentSoft: 'rgba(244, 201, 93, 0.14)',
    tagline: 'Hız ve Pop Kültür Düellosu',
    formatLabel: '4 Şıklı Arena',
  },
  'who-manifested': {
    accent: '#E6E2D8',
    accentSoft: 'rgba(230, 226, 216, 0.12)',
    tagline: 'Anonim Dilekler & Gizem Avı',
    formatLabel: 'Gizli Tahmin',
  },
  'common-mind': {
    accent: '#C8FF00',
    accentSoft: 'rgba(200, 255, 0, 0.13)',
    tagline: 'Kalabalıkla Aynı Frekansı Yakala',
    formatLabel: 'Çoğunluk Oyunu',
  },
  'emoji-cipher': {
    accent: '#22E58B',
    accentSoft: 'rgba(34, 229, 139, 0.13)',
    tagline: 'En Fazla 5 Emojiyle Şifre Çöz',
    formatLabel: 'Görsel Şifre',
  },
  'who-among-us': {
    accent: '#F4C95D',
    accentSoft: 'rgba(244, 201, 93, 0.14)',
    tagline: 'Canlı Grup Oylaması & İtiraf',
    formatLabel: 'Sahne Oylaması',
  },
  'midnight-panic': {
    accent: '#FF2E54',
    accentSoft: 'rgba(255, 46, 84, 0.14)',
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
      return <Zap className={className} style={style} strokeWidth={1.9} />;
    case 'who-manifested':
      return <Sparkles className={className} style={style} strokeWidth={1.9} />;
    case 'common-mind':
      return <Layers className={className} style={style} strokeWidth={1.9} />;
    case 'emoji-cipher':
      return <SmilePlus className={className} style={style} strokeWidth={1.9} />;
    case 'who-among-us':
      return <ScanEye className={className} style={style} strokeWidth={1.9} />;
    case 'midnight-panic':
      return <Flame className={className} style={style} strokeWidth={1.9} />;
  }
}
