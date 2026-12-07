import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import type { ManifestArenaCategory } from '@yilbasi/shared';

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

export type ManifestArenaQuestion = z.infer<typeof ManifestArenaQuestionSchema>;
export type PromptItem = z.infer<typeof PromptItemSchema>;
export type EmojiCipherItem = z.infer<typeof EmojiCipherItemSchema>;
export type MidnightPanicItem = z.infer<typeof MidnightPanicItemSchema>;

export interface GameDataPools {
  manifestArena: ManifestArenaQuestion[];
  whoManifested: PromptItem[];
  commonMind: PromptItem[];
  emojiCipher: EmojiCipherItem[];
  whoAmongUs: PromptItem[];
  midnightPanic: MidnightPanicItem[];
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
    whoManifested: readJsonPool('who-manifested.json', z.array(PromptItemSchema)),
    commonMind: readJsonPool('common-mind.json', z.array(PromptItemSchema)),
    emojiCipher: readJsonPool('emoji-cipher.json', z.array(EmojiCipherItemSchema)),
    whoAmongUs: readJsonPool('who-among-us.json', z.array(PromptItemSchema)),
    midnightPanic: readJsonPool('midnight-panic.json', z.array(MidnightPanicItemSchema)),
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
