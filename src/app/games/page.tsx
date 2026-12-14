import type { Metadata } from "next";
import { connection } from "next/server";

import { GameHub } from "@/components/games/GameHub";
import { PageTitle } from "@/components/PageTitle";
import { getAllLeaderboards } from "@/lib/data/leaderboard";

export const metadata: Metadata = { title: "미니게임" };

/** 어떤 게임을 열지는 주소의 ?game=… 으로 정해요. (GameHub가 읽어요) */
export default async function GamesPage() {
  await connection();
  const { boards, failed } = await getAllLeaderboards(10);

  return (
    <>
      <PageTitle emoji="🎮" title="미니게임" description="혼자 기록에 도전하거나, 친구들과 각자 휴대폰으로 겨뤄 보세요! 명예의 전당에 이름을 올려 봐요." />
      <GameHub initialBoards={boards} initialFailed={failed} />
    </>
  );
}
