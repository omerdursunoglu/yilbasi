import type { GameActionInput, GamePublicState } from '@yilbasi/shared';

const SAMPLE_TEXTS = [
  'Yeni yılda bol şans',
  'Kahve ve müzik',
  'Sürpriz tatil planı',
  'Gece yarısı eğlencesi',
  'Arkadaşlarla oyun',
  'Tam isabet tahmin',
];

const COMMON_MIND_WORDS = ['Kahve', 'Deniz', 'Müzik', 'Güneş', 'Kedi', 'Pizza'];

const SILENT_CLUES = ['ilginç', 'tanıdık', 'gizli', 'parlak', 'hızlı', 'sıcak'];

const TURKISH_WORDS_BY_LETTER: Record<string, string> = {
  A: 'Araba',
  B: 'Balon',
  C: 'Ceviz',
  Ç: 'Çiçek',
  D: 'Deniz',
  E: 'Elma',
  F: 'Fener',
  G: 'Güneş',
  H: 'Halı',
  I: 'Irmak',
  İ: 'İnci',
  J: 'Jilet',
  K: 'Kalem',
  L: 'Limon',
  M: 'Masa',
  N: 'Nehir',
  O: 'Orman',
  Ö: 'Ördek',
  P: 'Pasta',
  R: 'Rüzgar',
  S: 'Saat',
  Ş: 'Şapka',
  T: 'Tablo',
  U: 'Uçak',
  Ü: 'Üzüm',
  V: 'Vazo',
  Y: 'Yıldız',
  Z: 'Zeytin',
};

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

export class BotRunner {
  private readonly oneShotKeys = new Set<string>();
  private wordCounter = 0;

  reset(): void {
    this.oneShotKeys.clear();
  }

  private tryMarkOneShot(key: string): boolean {
    if (this.oneShotKeys.has(key)) {
      return false;
    }
    if (this.oneShotKeys.size > 2000) {
      this.oneShotKeys.clear();
    }
    this.oneShotKeys.add(key);
    return true;
  }

  buildAction(botId: string, state: GamePublicState): GameActionInput | null {
    switch (state.gameId) {
      case 'manifest-arena': {
        if (state.phase !== 'question' || state.mySubmission !== null) return null;
        const count = Math.max(1, state.question.options.length);
        return {
          kind: 'manifest-arena:answer',
          roundId: state.roundId,
          optionIndex: Math.floor(Math.random() * count),
        };
      }

      case 'manifest-quiz': {
        if (state.phase !== 'question' || state.mySubmission !== null) return null;
        const count = Math.max(1, state.question.options.length);
        return {
          kind: 'manifest-quiz:answer',
          roundId: state.roundId,
          optionIndex: Math.floor(Math.random() * count),
        };
      }

      case 'who-manifested': {
        if (state.phase === 'collecting' && state.myManifestStatus === 'none') {
          return {
            kind: 'who-manifested:submit',
            roundId: state.roundId,
            text: pickRandom(SAMPLE_TEXTS),
          };
        }
        if (
          state.phase === 'guessing' &&
          state.currentManifest &&
          !state.votedPlayerIds.includes(botId)
        ) {
          const candidates = state.currentManifest.candidates.filter((c) => c.id !== botId);
          const target = candidates.length > 0 ? pickRandom(candidates) : state.currentManifest.candidates[0];
          if (!target) return null;
          return {
            kind: 'who-manifested:vote',
            roundId: state.roundId,
            manifestId: state.currentManifest.manifestId,
            authorId: target.id,
          };
        }
        return null;
      }

      case 'common-mind': {
        if (state.phase !== 'answering' || state.myAnswerStatus !== 'none') return null;
        return {
          kind: 'common-mind:submit',
          roundId: state.roundId,
          text: pickRandom(COMMON_MIND_WORDS),
        };
      }

      case 'emoji-cipher': {
        if (state.phase === 'narrator-picking' && state.narratorId === botId) {
          return {
            kind: 'emoji-cipher:set-emojis',
            roundId: state.roundId,
            emojis: ['🎬', '✨', '🔥'],
          };
        }
        if (state.phase === 'guessing' && state.narratorId !== botId && !state.mySolved) {
          if (!this.tryMarkOneShot(`emoji:${state.roundId}:${botId}`)) return null;
          return {
            kind: 'emoji-cipher:guess',
            roundId: state.roundId,
            text: 'Tahmin',
          };
        }
        return null;
      }

      case 'who-among-us': {
        if (state.phase !== 'voting' || state.votedPlayerIds.includes(botId)) return null;
        if (state.candidates.length === 0) return null;
        const target = pickRandom(state.candidates);
        return {
          kind: 'who-among-us:vote',
          roundId: state.roundId,
          candidateId: target.id,
        };
      }

      case 'midnight-panic': {
        if (state.phase !== 'playing' || state.currentHolderId !== botId) return null;
        const upper = state.letter.toLocaleUpperCase('tr-TR');
        const base = TURKISH_WORDS_BY_LETTER[upper] ?? `${upper}elime`;
        this.wordCounter += 1;
        const used = new Set(state.usedWords.map((w) => w.word.toLocaleLowerCase('tr-TR')));
        const word = used.has(base.toLocaleLowerCase('tr-TR'))
          ? `${base}${this.wordCounter}`
          : base;
        return {
          kind: 'midnight-panic:word',
          roundId: state.roundId,
          word,
        };
      }

      case 'silent-agent': {
        if (state.phase === 'clue' && state.myClueStatus === 'none') {
          return {
            kind: 'silent-agent:clue',
            roundId: state.roundId,
            text: pickRandom(SILENT_CLUES),
          };
        }
        if (state.phase === 'voting' && !state.votedPlayerIds.includes(botId)) {
          const others = state.cards.filter((c) => c.playerId !== botId);
          const target = others.length > 0 ? pickRandom(others) : state.cards[0];
          if (!target) return null;
          return {
            kind: 'silent-agent:vote',
            roundId: state.roundId,
            targetId: target.playerId,
          };
        }
        return null;
      }

      case 'bluff-master': {
        if (state.phase === 'writing' && state.myLieStatus === 'none') {
          return {
            kind: 'bluff-master:lie',
            roundId: state.roundId,
            text: pickRandom(SAMPLE_TEXTS),
          };
        }
        if (state.phase === 'voting' && !state.votedPlayerIds.includes(botId)) {
          const valid = state.choices.filter((c) => !c.isMine);
          const target = valid.length > 0 ? pickRandom(valid) : state.choices[0];
          if (!target) return null;
          return {
            kind: 'bluff-master:vote',
            roundId: state.roundId,
            choiceId: target.choiceId,
          };
        }
        return null;
      }

      case 'chaos-duel': {
        if (state.phase === 'writing' && state.myMatchupId && state.mySubmissionStatus === 'none') {
          return {
            kind: 'chaos-duel:submit',
            roundId: state.roundId,
            text: pickRandom(SAMPLE_TEXTS),
          };
        }
        if (
          state.phase === 'voting' &&
          state.currentMatchup &&
          !state.currentMatchup.isParticipant &&
          !state.currentMatchup.votedPlayerIds.includes(botId) &&
          state.currentMatchup.submissions.length > 0
        ) {
          const target = pickRandom(state.currentMatchup.submissions);
          return {
            kind: 'chaos-duel:vote',
            roundId: state.roundId,
            matchupId: state.currentMatchup.matchupId,
            submissionId: target.submissionId,
          };
        }
        return null;
      }

      case 'share-or-steal': {
        if (state.phase === 'bluff' && state.myPair && state.myPair.myBluffIndex === null) {
          return {
            kind: 'share-or-steal:bluff',
            roundId: state.roundId,
            cardIndex: Math.floor(Math.random() * 4),
          };
        }
        if (state.phase === 'decision') {
          if (state.myPair && state.myPair.myChoice === null) {
            return {
              kind: 'share-or-steal:decide',
              roundId: state.roundId,
              choice: Math.random() < 0.5 ? 'share' : 'steal',
            };
          }
          if (state.isVipSpectator && state.myVipPrediction === null) {
            return {
              kind: 'share-or-steal:vip-predict',
              roundId: state.roundId,
              prediction: pickRandom(['both-share', 'one-steals', 'both-steal'] as const),
            };
          }
        }
        return null;
      }

      case 'cursed-gifts': {
        if (
          state.phase === 'choosing' &&
          state.myStatus === 'active' &&
          state.myDecision === null
        ) {
          const cashOut = state.stepNumber >= 3 && Math.random() < 0.45;
          return {
            kind: 'cursed-gifts:decide',
            roundId: state.roundId,
            stepNumber: state.stepNumber,
            decision: cashOut ? 'cash-out' : 'continue',
          };
        }
        return null;
      }

      case 'blind-ranking': {
        if (state.phase !== 'placing' || state.placedCurrentItemPlayerIds.includes(botId)) {
          return null;
        }
        const usedSlots = new Set(Object.keys(state.mySlots).map((k) => Number(k)));
        const freeSlots = [1, 2, 3, 4, 5].filter((s) => !usedSlots.has(s));
        if (freeSlots.length === 0) return null;
        return {
          kind: 'blind-ranking:place',
          roundId: state.roundId,
          itemIndex: state.itemIndex,
          slot: pickRandom(freeSlots),
        };
      }

      case 'closest-shot': {
        if (state.phase !== 'answering' || state.myGuess !== null) return null;
        return {
          kind: 'closest-shot:submit',
          roundId: state.roundId,
          value: Math.floor(Math.random() * 100) + 1,
        };
      }

      case 'wavelength': {
        if (
          state.phase === 'medium-clue' &&
          state.mediumId === botId &&
          state.clueStatus === 'none'
        ) {
          return {
            kind: 'wavelength:clue',
            roundId: state.roundId,
            clue: 'Orta karar',
          };
        }
        if (
          state.phase === 'guessing' &&
          state.mediumId !== botId &&
          state.myGuess === null
        ) {
          return {
            kind: 'wavelength:guess',
            roundId: state.roundId,
            value: Math.floor(Math.random() * 101),
          };
        }
        return null;
      }

      case 'catch-lyrics': {
        if (state.phase !== 'playing' || state.solvedPlayerIds.includes(botId)) return null;
        if (!this.tryMarkOneShot(`lyrics:${state.roundId}:${botId}`)) return null;
        const count = Math.max(1, Math.min(10, state.wordCount));
        return {
          kind: 'catch-lyrics:submit',
          roundId: state.roundId,
          indices: Array.from({ length: count }, (_, i) => i),
        };
      }

      case 'pixel-draw': {
        if (state.phase !== 'drawing') return null;
        if (state.drawerId === botId) {
          if (!this.tryMarkOneShot(`draw:${state.roundId}:${botId}`)) return null;
          return {
            kind: 'pixel-draw:stroke',
            roundId: state.roundId,
            deltas: [
              { index: 22, color: 1 },
              { index: 27, color: 1 },
              { index: 52, color: 2 },
              { index: 53, color: 2 },
              { index: 54, color: 2 },
              { index: 55, color: 2 },
              { index: 56, color: 2 },
              { index: 57, color: 2 },
            ],
          };
        }
        if (!state.mySolved) {
          if (!this.tryMarkOneShot(`draw-guess:${state.roundId}:${botId}`)) return null;
          return {
            kind: 'pixel-draw:guess',
            roundId: state.roundId,
            text: 'Tahmin',
          };
        }
        return null;
      }
    }
  }
}
