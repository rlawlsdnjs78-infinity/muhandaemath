import type { Metadata } from "next";
import { connection } from "next/server";

import { GameHub } from "@/components/games/GameHub";
import { PageTitle } from "@/components/PageTitle";
import { getAllLeaderboards } from "@/lib/data/leaderboard";
import { isGameId } from "@/lib/games";

export const metadata: Metadata = { title: "미니게임" };

export default async function GamesPage({ searchParams }: PageProps<"/games">) {
  await connection();
  const { game } = await searchParams;
  const initialGame = isGameId(game) ? game : "prime_factor";
  const { boards, failed } = await getAllLeaderboards(10);

  return (
    <>
      <PageTitle emoji="🎮" title="미니게임" description="혼자 기록에 도전하거나, 친구들과 각자 휴대폰으로 겨뤄 보세요! 명예의 전당에 이름을 올려 봐요." />
      <GameHub initialGame={initialGame} initialBoards={boards} initialFailed={failed} />
    </>
  );
}
