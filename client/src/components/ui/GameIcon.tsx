import {
  Crown,
  Grid3X3,
  Radio,
  Lightbulb,
  WholeWord,
  Flame,
  Route,
  ScanEye,
  Target,
  ArrowDownUp,
} from 'lucide-react';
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
  pulse: {
    accent: '#352342',
    accentSoft: '#a78bfa66',
    tagline: GAME_CATALOG.pulse.description,
    formatLabel: 'Hafıza',
  },
  poll: {
    accent: '#352342',
    accentSoft: '#22d3ee66',
    tagline: GAME_CATALOG.poll.description,
    formatLabel: 'Oylama',
  },
  lights: {
    accent: '#352342',
    accentSoft: '#facc1566',
    tagline: GAME_CATALOG.lights.description,
    formatLabel: 'Bulmaca',
  },
  word: {
    accent: '#352342',
    accentSoft: '#fb718566',
    tagline: GAME_CATALOG.word.description,
    formatLabel: 'Kelime',
  },
  bid: {
    accent: '#352342',
    accentSoft: '#fb923c66',
    tagline: GAME_CATALOG.bid.description,
    formatLabel: 'Blöf',
  },
  maze: {
    accent: '#352342',
    accentSoft: '#34d39966',
    tagline: GAME_CATALOG.maze.description,
    formatLabel: 'Rota',
  },
  odd: {
    accent: '#352342',
    accentSoft: '#f472b666',
    tagline: GAME_CATALOG.odd.description,
    formatLabel: 'Dikkat',
  },
  sum: {
    accent: '#352342',
    accentSoft: '#a3e63566',
    tagline: GAME_CATALOG.sum.description,
    formatLabel: 'Sayı',
  },
  sort: {
    accent: '#352342',
    accentSoft: '#60a5fa66',
    tagline: GAME_CATALOG.sort.description,
    formatLabel: 'Sıralama',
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
    case 'pulse':
      return <Grid3X3 className={className} style={style} aria-hidden />;
    case 'poll':
      return <Radio className={className} style={style} aria-hidden />;
    case 'lights':
      return <Lightbulb className={className} style={style} aria-hidden />;
    case 'word':
      return <WholeWord className={className} style={style} aria-hidden />;
    case 'bid':
      return <Flame className={className} style={style} aria-hidden />;
    case 'maze':
      return <Route className={className} style={style} aria-hidden />;
    case 'odd':
      return <ScanEye className={className} style={style} aria-hidden />;
    case 'sum':
      return <Target className={className} style={style} aria-hidden />;
    case 'sort':
      return <ArrowDownUp className={className} style={style} aria-hidden />;
  }
}
