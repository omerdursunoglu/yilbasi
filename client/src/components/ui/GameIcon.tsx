import { Crown, Layers, Grid3X3, NotebookPen, MoonStar } from 'lucide-react';
import { GAME_CATALOG } from '@yilbasi/shared';
import type { GameId } from '@yilbasi/shared';

interface GameVisualMeta {
  accent: string;
  accentSoft: string;
  tagline: string;
  formatLabel: string;
}

export const STAGE_GAME_THEME: Record<GameId, GameVisualMeta> = {
  'manifest-quiz': {
    accent: '#4F6603',
    accentSoft: '#EFF7C9',
    tagline: 'Gerçek Manifam Testi • 2026 Güncel',
    formatLabel: '25 Güncel Soru • 2026',
  },
  onu: {
    accent: '#352342',
    accentSoft: '#FAC5B4',
    tagline: GAME_CATALOG.onu.description,
    formatLabel: 'Kart · 2+ kişi',
  },
  tombala: {
    accent: '#352342',
    accentSoft: '#B6EADB',
    tagline: GAME_CATALOG.tombala.description,
    formatLabel: 'Şans · 1+ kişi',
  },
  isim: {
    accent: '#352342',
    accentSoft: '#FFDE8F',
    tagline: GAME_CATALOG.isim.description,
    formatLabel: 'Kelime · 2+ kişi',
  },
  vampir: {
    accent: '#352342',
    accentSoft: '#D5C4FF',
    tagline: GAME_CATALOG.vampir.description,
    formatLabel: 'Gizli rol · 4+ kişi',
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
    case 'manifest-quiz':
      return <Crown className={className} style={style} strokeWidth={2.1} aria-hidden="true" />;
    case 'onu':
      return <Layers className={className} style={style} aria-hidden />;
    case 'tombala':
      return <Grid3X3 className={className} style={style} aria-hidden />;
    case 'isim':
      return <NotebookPen className={className} style={style} aria-hidden />;
    case 'vampir':
      return <MoonStar className={className} style={style} aria-hidden />;
  }
}
