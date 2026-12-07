import type { BestNSetting, GameId, LeaderboardEntry } from './types.js';

export const F1_POINTS_BY_RANK: readonly number[] = [25, 18, 15, 12, 10, 8, 6, 4, 2];
export const F1_PARTICIPATION_POINTS = 1;

export function getF1PointsForRank(rank: number): number {
  if (rank <= 0) return 0;
  const indexed = F1_POINTS_BY_RANK[rank - 1];
  return indexed !== undefined ? indexed : F1_PARTICIPATION_POINTS;
}

export interface CompletedGameRecord {
  id: string;
  gameId: GameId;
  finishedAt: number;
  results: Array<{
    playerId: string;
    score: number;
    rank: number;
    f1Points: number;
  }>;
}

/**
 * Ranks players for a single game using dense/standard competition ranking (1, 1, 3...)
 * and awards F1 points based on placement. Only players with participation in the game
 * (present in participantIds) receive placement/participation F1 points.
 */
export function computeGamePlacements(
  participants: Array<{ playerId: string; score: number; joinedAt: number }>
): Array<{ playerId: string; score: number; rank: number; f1Points: number }> {
  const sorted = [...participants].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.joinedAt - b.joinedAt;
  });

  const output: Array<{ playerId: string; score: number; rank: number; f1Points: number }> = [];
  let prevScore: number | null = null;
  let prevRank = 1;

  for (let i = 0; i < sorted.length; i++) {
    const item = sorted[i]!;
    const rank = prevScore !== null && item.score === prevScore ? prevRank : i + 1;
    prevScore = item.score;
    prevRank = rank;
    output.push({
      playerId: item.playerId,
      score: item.score,
      rank,
      f1Points: getF1PointsForRank(rank),
    });
  }

  return output;
}

export interface OverallPlayerSummary {
  overallPoints: number;
  gamesPlayedCount: number;
  bestGamePoints: number[];
}

/**
 * Computes each player's overall championship score using the F1 + Best-N rule.
 * Late joiners can compete fairly by counting only their top N game finishes (default N = 3).
 */
export function computeOverallScoreForPlayer(
  playerId: string,
  completedGames: readonly CompletedGameRecord[],
  bestN: BestNSetting
): OverallPlayerSummary {
  const f1Scores: number[] = [];

  for (const game of completedGames) {
    const found = game.results.find((r) => r.playerId === playerId);
    if (found) {
      f1Scores.push(found.f1Points);
    }
  }

  const desc = [...f1Scores].sort((a, b) => b - a);
  const limit = bestN === 'all' ? desc.length : bestN;
  const bestSlice = desc.slice(0, limit);
  const overallPoints = bestSlice.reduce((sum, val) => sum + val, 0);

  return {
    overallPoints,
    gamesPlayedCount: f1Scores.length,
    bestGamePoints: bestSlice,
  };
}

export function sortLeaderboardEntries(
  entries: Omit<LeaderboardEntry, 'rank'>[]
): LeaderboardEntry[] {
  const sorted = [...entries].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.nickname.localeCompare(b.nickname, 'tr');
  });

  let prevScore: number | null = null;
  let prevRank = 1;
  return sorted.map((entry, idx) => {
    const rank = prevScore !== null && entry.score === prevScore ? prevRank : idx + 1;
    prevScore = entry.score;
    prevRank = rank;
    return {
      ...entry,
      rank,
    };
  });
}
