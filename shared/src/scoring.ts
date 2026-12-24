import type { BestNSetting, GameId, LeaderboardEntry } from './types.js';

export interface CompletedGameRecord {
  id: string;
  gameId: GameId;
  finishedAt: number;
  results: Array<{
    playerId: string;
    score: number;
    rank: number;
    leaguePoints: number;
  }>;
}

export function computeGamePlacements(
  participants: Array<{ playerId: string; score: number; joinedAt: number }>,
  maximum: number,
): Array<{ playerId: string; score: number; rank: number; leaguePoints: number }> {
  const sorted = [...participants].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.joinedAt - b.joinedAt;
  });

  const output: Array<{ playerId: string; score: number; rank: number; leaguePoints: number }> = [];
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
      leaguePoints: maximum > 0 ? Math.min(100, Math.round((100 * item.score) / maximum)) : 0,
    });
  }

  return output;
}

export interface OverallPlayerSummary {
  overallPoints: number;
  gamesPlayedCount: number;
  bestGamePoints: number[];
}

export function computeOverallScoreForPlayer(
  playerId: string,
  completedGames: readonly CompletedGameRecord[],
  bestN: BestNSetting,
): OverallPlayerSummary {
  const personalBests = new Map<GameId, number>();

  for (const game of completedGames) {
    const found = game.results.find((r) => r.playerId === playerId);
    if (found) {
      personalBests.set(game.gameId, Math.max(found.leaguePoints, personalBests.get(game.gameId) ?? 0));
    }
  }

  const desc = [...personalBests.values()].sort((a, b) => b - a);
  const limit = bestN === 'all' ? desc.length : bestN;
  const bestSlice = desc.slice(0, limit);
  const overallPoints = bestSlice.reduce((sum, val) => sum + val, 0);

  return {
    overallPoints,
    gamesPlayedCount: personalBests.size,
    bestGamePoints: bestSlice,
  };
}

export function sortLeaderboardEntries(entries: Omit<LeaderboardEntry, 'rank'>[]): LeaderboardEntry[] {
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
