import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import type {
  ManifestArenaCategory,
  ManifestQuizOrderMode,
  ManifestQuizQuestionCount,
} from '@yilbasi/shared';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../../data');

const ManifestArenaQuestionSchema = z.object({
  id: z.string(),
  category: z.enum(['music-pop', 'gundem-2026']),
  categoryLabel: z.string(),
  prompt: z.string(),
  options: z.array(z.string()).length(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string(),
});

const PromptItemSchema = z.object({
  id: z.string(),
  prompt: z.string(),
});

const EmojiCipherItemSchema = z.object({
  id: z.string(),
  categoryLabel: z.string(),
  title: z.string(),
  aliases: z.array(z.string()),
  hint: z.string(),
});

const MidnightPanicItemSchema = z.object({
  id: z.string(),
  category: z.string(),
  letter: z.string().min(1).max(2),
});

const ManifestQuizQuestionSchema = z.object({
  id: z.string(),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  category: z.string(),
  question: z.string(),
  options: z.array(z.string()).length(4),
  correctIndex: z.number().int().min(0).max(3),
  funFact: z.string(),
});

const SilentAgentPairSchema = z.object({
  id: z.string(),
  mainWord: z.string().min(1),
  agentWord: z.string().min(1),
  category: z.string().optional(),
});

const BluffMasterItemSchema = z.object({
  id: z.string(),
  prompt: z.string().min(1),
  answer: z.string().min(1),
  funFact: z.string().optional(),
});

const BlindRankingItemSchema = z.object({
  id: z.string(),
  theme: z.string().min(1),
  items: z.array(z.string().min(1)).length(5),
});

const ClosestShotItemSchema = z.object({
  id: z.string(),
  category: z.string().min(1),
  prompt: z.string().min(1),
  answer: z.number().finite(),
  unit: z.string().min(1),
  funFact: z.string().min(1),
});

const WavelengthItemSchema = z.object({
  id: z.string(),
  left: z.string().min(1),
  right: z.string().min(1),
});

const CatchLyricsItemSchema = z.object({
  id: z.string(),
  words: z.array(z.string().min(1)).min(4).max(8),
  context: z.string().min(1),
});

const PixelDrawItemSchema = z.object({
  id: z.string(),
  word: z.string().min(1),
  aliases: z.array(z.string()).default([]),
  category: z.string().min(1),
});

export type ManifestArenaQuestion = z.infer<typeof ManifestArenaQuestionSchema>;
export type ManifestQuizQuestion = z.infer<typeof ManifestQuizQuestionSchema>;
export type PromptItem = z.infer<typeof PromptItemSchema>;
export type EmojiCipherItem = z.infer<typeof EmojiCipherItemSchema>;
export type MidnightPanicItem = z.infer<typeof MidnightPanicItemSchema>;
export type SilentAgentPair = z.infer<typeof SilentAgentPairSchema>;
export type BluffMasterItem = z.infer<typeof BluffMasterItemSchema>;
export type BlindRankingItem = z.infer<typeof BlindRankingItemSchema>;
export type ClosestShotItem = z.infer<typeof ClosestShotItemSchema>;
export type WavelengthItem = z.infer<typeof WavelengthItemSchema>;
export type CatchLyricsItem = z.infer<typeof CatchLyricsItemSchema>;
export type PixelDrawItem = z.infer<typeof PixelDrawItemSchema>;

export interface GameDataPools {
  manifestArena: ManifestArenaQuestion[];
  manifestQuiz: ManifestQuizQuestion[];
  whoManifested: PromptItem[];
  commonMind: PromptItem[];
  emojiCipher: EmojiCipherItem[];
  whoAmongUs: PromptItem[];
  midnightPanic: MidnightPanicItem[];
  silentAgent: SilentAgentPair[];
  bluffMaster: BluffMasterItem[];
  chaosDuel: PromptItem[];
  blindRanking: BlindRankingItem[];
  closestShot: ClosestShotItem[];
  wavelength: WavelengthItem[];
  catchLyrics: CatchLyricsItem[];
  pixelDraw: PixelDrawItem[];
}

function readJsonPool<T>(filename: string, schema: z.ZodType<T[]>): T[] {
  const fullPath = path.join(DATA_DIR, filename);
  const raw = fs.readFileSync(fullPath, 'utf8');
  return schema.parse(JSON.parse(raw));
}

let cachedPools: GameDataPools | null = null;

export function loadGameDataPools(): GameDataPools {
  if (cachedPools) return cachedPools;
  cachedPools = {
    manifestArena: readJsonPool('manifest-arena.json', z.array(ManifestArenaQuestionSchema)),
    manifestQuiz: readJsonPool('manifestQuiz.json', z.array(ManifestQuizQuestionSchema)),
    whoManifested: readJsonPool('who-manifested.json', z.array(PromptItemSchema)),
    commonMind: readJsonPool('common-mind.json', z.array(PromptItemSchema)),
    emojiCipher: readJsonPool('emoji-cipher.json', z.array(EmojiCipherItemSchema)),
    whoAmongUs: readJsonPool('who-among-us.json', z.array(PromptItemSchema)),
    midnightPanic: readJsonPool('midnight-panic.json', z.array(MidnightPanicItemSchema)),
    silentAgent: readJsonPool('silentAgent.json', z.array(SilentAgentPairSchema)),
    bluffMaster: readJsonPool('bluffMaster.json', z.array(BluffMasterItemSchema)),
    chaosDuel: readJsonPool('chaosDuel.json', z.array(PromptItemSchema)),
    blindRanking: readJsonPool('blindRanking.json', z.array(BlindRankingItemSchema)),
    closestShot: readJsonPool('closestShot.json', z.array(ClosestShotItemSchema)),
    wavelength: readJsonPool('wavelength.json', z.array(WavelengthItemSchema)),
    catchLyrics: readJsonPool('catchLyrics.json', z.array(CatchLyricsItemSchema)),
    pixelDraw: readJsonPool('pixelDraw.json', z.array(PixelDrawItemSchema)),
  };
  return cachedPools;
}

export function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

export function filterManifestArenaByCategory(
  questions: readonly ManifestArenaQuestion[],
  category: ManifestArenaCategory
): ManifestArenaQuestion[] {
  if (category === 'mixed') return [...questions];
  return questions.filter((q) => q.category === category);
}

/**
 * Selects unique questions for Manifest Quiz without duplicates.
 * In 'progressive' mode, orders them Kolay -> Orta -> Zor.
 */
export function selectManifestQuizQuestions(
  questions: readonly ManifestQuizQuestion[],
  count: ManifestQuizQuestionCount | number,
  orderMode: ManifestQuizOrderMode
): ManifestQuizQuestion[] {
  const targetCount = Math.min(questions.length, Math.max(1, count));
  if (orderMode === 'shuffled') {
    return shuffleArray(questions).slice(0, targetCount);
  }

  const easy = shuffleArray(questions.filter((q) => q.difficulty === 'easy'));
  const medium = shuffleArray(questions.filter((q) => q.difficulty === 'medium'));
  const hard = shuffleArray(questions.filter((q) => q.difficulty === 'hard'));

  if (targetCount >= questions.length) {
    return [...easy, ...medium, ...hard];
  }

  // Proportional tier distribution (e.g. 10 -> 3/4/3, 15 -> 5/6/4)
  const easyCount = Math.min(easy.length, Math.max(1, Math.round((targetCount * easy.length) / questions.length)));
  const hardCount = Math.min(hard.length, Math.max(1, Math.round((targetCount * hard.length) / questions.length)));
  const mediumCount = Math.min(medium.length, Math.max(0, targetCount - easyCount - hardCount));

  const selected = [
    ...easy.slice(0, easyCount),
    ...medium.slice(0, mediumCount),
    ...hard.slice(0, hardCount),
  ];

  // Fill any remaining slots if rounding left a gap
  if (selected.length < targetCount) {
    const usedIds = new Set(selected.map((q) => q.id));
    const remaining = shuffleArray(questions.filter((q) => !usedIds.has(q.id))).slice(
      0,
      targetCount - selected.length
    );
    const tierOrder: Record<ManifestQuizQuestion['difficulty'], number> = {
      easy: 0,
      medium: 1,
      hard: 2,
    };
    return [...selected, ...remaining].sort((a, b) => tierOrder[a.difficulty] - tierOrder[b.difficulty]);
  }

  return selected;
}
