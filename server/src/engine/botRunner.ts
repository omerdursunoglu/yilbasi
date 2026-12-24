import { matches, type GameActionInput, type GamePublicState } from '@yilbasi/shared';
const examples =
  'Ayşe Bora Can Çınar Deniz Ece Ferit Gül Hasan İpek Kerem Leyla Murat Naz Osman Pelin Rana Selin Tolga Umut Yasemin Zeynep'.split(
    ' ',
  );
export class BotRunner {
  reset() {}
  buildAction(id: string, s: GamePublicState): GameActionInput | null {
    if (s.phase !== 'question' || s.submittedPlayerIds.includes(id)) return null;
    const roundId = s.roundId;
    if (s.gameId === 'manifest-quiz')
      return { kind: 'manifest-quiz:answer', roundId, optionIndex: Math.floor(Math.random() * 4) };
    const base = { kind: 'party:play', roundId } as const;
    if (s.stage === 'yaz')
      return {
        ...base,
        move: 'write',
        words: [examples.find((x) => x.startsWith(s.letter))!, '', '', '', ''],
      };
    if (s.stage === 'oyla') {
      const entry = s.entries.find((e) => e.challenger && e.owner !== id && !e.vote);
      if (entry) return { ...base, move: 'vote', target: entry.key, vote: 'yes' };
    }
    if (s.stage === 'hamle' && s.turn === id) {
      for (const card of s.hand) {
        const pile = s.piles.findIndex((x) => matches(x, card));
        if (pile >= 0) return { ...base, move: 'play', card, pile };
      }
      return { ...base, move: 'draw' };
    }
    if (s.targets.length && !s.choice)
      return {
        ...base,
        move: 'target',
        target: s.targets[Math.floor(Math.random() * s.targets.length)],
      };
    return null;
  }
}
