import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import type { ManifestQuizOrderMode, ManifestQuizQuestionCount } from '@yilbasi/shared';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../../data');

const ManifestQuizQuestionSchema = z.object({
  id: z.string(),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  category: z.string(),
  question: z.string(),
  options: z.array(z.string()).length(4),
  correctIndex: z.number().int().min(0).max(3),
  funFact: z.string(),
});

export type ManifestQuizQuestion = z.infer<typeof ManifestQuizQuestionSchema>;
interface GameDataPools {
  manifestQuiz: ManifestQuizQuestion[];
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
    manifestQuiz: readJsonPool('manifestQuiz.json', z.array(ManifestQuizQuestionSchema)),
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

export function selectManifestQuizQuestions(
  questions: readonly ManifestQuizQuestion[],
  count: ManifestQuizQuestionCount | number,
  orderMode: ManifestQuizOrderMode,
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
  const easyCount = Math.min(
    easy.length,
    Math.max(1, Math.round((targetCount * easy.length) / questions.length)),
  );
  const hardCount = Math.min(
    hard.length,
    Math.max(1, Math.round((targetCount * hard.length) / questions.length)),
  );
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
      targetCount - selected.length,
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
