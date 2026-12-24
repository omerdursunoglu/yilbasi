import { adjacent } from '@yilbasi/shared';
import type { GameActionInput, GamePublicState } from '@yilbasi/shared';
import { shuffleArray } from '../data/loader.js';
export class BotRunner {
  reset() {}
  buildAction(id: string, s: GamePublicState): GameActionInput | null {
    if (s.phase !== 'question' || s.submittedPlayerIds.includes(id)) return null;
    const roundId = s.roundId;
    if (s.gameId === 'manifest-quiz')
      return { kind: 'manifest-quiz:answer', roundId, optionIndex: Math.floor(Math.random() * 4) };
    if (s.gameId === 'maze') {
      const tiles = s.tiles;
      const route = [0];
      function search(pos: number): boolean {
        if (pos === 24) return route.includes(tiles.indexOf('★'));
        for (const i of [pos + 1, pos + 5, pos - 1, pos - 5]) {
          if (i < 0 || i >= 25 || tiles[i] === '#' || !adjacent(pos, i, 5) || route.includes(i))
            continue;
          route.push(i);
          if (search(i)) return true;
          route.pop();
        }
        return false;
      }
      return search(0) ? { kind: 'arcade:lock', roundId, picks: route.slice(1) } : null;
    }
    const picks =
      s.gameId === 'poll'
        ? [Math.round(Math.random()), Math.round(Math.random() * 100)]
        : shuffleArray(s.tiles.map((_, i) => i)).slice(0, s.count);
    return { kind: 'arcade:lock', roundId, picks };
  }
}
