import { GAME_IDS, type GameId } from "@/lib/games";
import { selectFrom } from "@/lib/supabase/public-client";
import type { Leaderboards, ReadResult, ScoreEntry } from "@/lib/types";

/**
 * 명예의 전당 읽기 (서버 컴포넌트와 브라우저 모두에서 사용)
 * 읽기 전용 연결 + RLS 때문에 숨김 처리된 기록은 오지 않아요.
 */
export async function getLeaderboard(game: GameId, limit = 10): Promise<ReadResult<ScoreEntry>> {
  const query = selectFrom("game_scores", "id, nickname, score, created_at");
  if (!query) return { items: [], failed: true };

  try {
    const { data, error } = await query
      .eq("game", game)
      .order("score", { ascending: false })
      .order("created_at", { ascending: true })
      .limit(limit);
    if (error) return { items: [], failed: true };
    return { items: (data ?? []) as unknown as ScoreEntry[], failed: false };
  } catch {
    return { items: [], failed: true };
  }
}

export async function getAllLeaderboards(
  limit = 10,
): Promise<{ boards: Leaderboards; failed: boolean }> {
  const results = await Promise.all(GAME_IDS.map((game) => getLeaderboard(game, limit)));
  const boards = Object.fromEntries(
    GAME_IDS.map((game, index) => [game, results[index].items]),
  ) as Leaderboards;
  return { boards, failed: results.some((result) => result.failed) };
}
