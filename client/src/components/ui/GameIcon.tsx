import {
  Crosshair,
  Crown,
  EyeOff,
  Flame,
  Gift,
  Handshake,
  Layers,
  ListOrdered,
  Music2,
  Palette,
  Radio,
  ScanEye,
  SmilePlus,
  Sparkles,
  Swords,
  Theater,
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
  'silent-agent': {
    accent: '#EC5298',
    accentSoft: '#FCE6F0',
    tagline: 'Gizli Kelime & Casus Avı',
    formatLabel: 'Blöf & Kaos',
  },
  'bluff-master': {
    accent: '#9A4D00',
    accentSoft: '#FFF3D4',
    tagline: 'Gerçek Gibi Yalan Uydur',
    formatLabel: 'Blöf & Kaos',
  },
  'chaos-duel': {
    accent: '#7E22CE',
    accentSoft: '#F3E8FF',
    tagline: 'Anonim VS Sahne Kapışması',
    formatLabel: 'Blöf & Kaos',
  },
  'share-or-steal': {
    accent: '#E11D48',
    accentSoft: '#FFE4E6',
    tagline: 'Sessiz Blöf & 200 Puan İkilemi',
    formatLabel: 'Blöf & Kaos',
  },
  'cursed-gifts': {
    accent: '#B45309',
    accentSoft: '#FEF3C7',
    tagline: '12 Hediye Kutusu • 3 Lanet',
    formatLabel: 'Refleks & Şans',
  },
  'blind-ranking': {
    accent: '#6D28D9',
    accentSoft: '#EDE9FE',
    tagline: '1-5 Arası Kör Sıralama',
    formatLabel: 'Zevk & Tahmin',
  },
  'closest-shot': {
    accent: '#0369A1',
    accentSoft: '#E0F2FE',
    tagline: 'Sayı Doğrusu Tahmin Radarı',
    formatLabel: 'Zevk & Tahmin',
  },
  wavelength: {
    accent: '#7E22CE',
    accentSoft: '#F3E8FF',
    tagline: 'Neon Kadran & Medyum İpucu',
    formatLabel: 'Zevk & Tahmin',
  },
  'catch-lyrics': {
    accent: '#C91868',
    accentSoft: '#FCE6F0',
    tagline: 'Klavyesiz Hızlı Söz Sıralama',
    formatLabel: 'Bilgi & Söz',
  },
  'pixel-draw': {
    accent: '#0C7A4D',
    accentSoft: '#E2F7EE',
    tagline: '10x10 Canlı Piksel Çiz & Bil',
    formatLabel: 'Refleks & Şans',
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
    case 'silent-agent':
      return <EyeOff className={className} style={style} strokeWidth={2.1} aria-hidden="true" />;
    case 'bluff-master':
      return <Theater className={className} style={style} strokeWidth={2.1} aria-hidden="true" />;
    case 'chaos-duel':
      return <Swords className={className} style={style} strokeWidth={2.1} aria-hidden="true" />;
    case 'share-or-steal':
      return <Handshake className={className} style={style} strokeWidth={2.1} aria-hidden="true" />;
    case 'cursed-gifts':
      return <Gift className={className} style={style} strokeWidth={2.1} aria-hidden="true" />;
    case 'blind-ranking':
      return <ListOrdered className={className} style={style} strokeWidth={2.1} aria-hidden="true" />;
    case 'closest-shot':
      return <Crosshair className={className} style={style} strokeWidth={2.1} aria-hidden="true" />;
    case 'wavelength':
      return <Radio className={className} style={style} strokeWidth={2.1} aria-hidden="true" />;
    case 'catch-lyrics':
      return <Music2 className={className} style={style} strokeWidth={2.1} aria-hidden="true" />;
    case 'pixel-draw':
      return <Palette className={className} style={style} strokeWidth={2.1} aria-hidden="true" />;
  }
}
