import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { NoticeItem } from "@/components/NoticeItem";
import { OpenHashDetails } from "@/components/OpenHashDetails";
import { PageTitle } from "@/components/PageTitle";
import { EmptyState, LoadFailed } from "@/components/StatusMessages";
import { getNotices } from "@/lib/data/queries";
import { getMember } from "@/lib/members";
import { isTeacherSafe } from "@/lib/teacher";

export const metadata: Metadata = { title: "공지사항" };

/** 선생님 계정인지 (확인 중 오류가 나면 버튼만 숨겨요) */
async function canWriteNotice(): Promise<boolean> {
  try {
    return await isTeacherSafe(await getMember());
  } catch {
    return false;
  }
}

export default async function NoticesPage() {
  await connection();
  // 중요 공지(📌)가 맨 위, 그다음 최신순
  const [{ items, failed }, teacher] = await Promise.all([getNotices(), canWriteNotice()]);

  return (
    <>
      <PageTitle
        emoji="📢"
        title="공지사항"
        description="선생님이 알려 주는 소식이에요. 제목을 누르면 내용이 펼쳐져요."
        action={
          teacher ? (
            <Link href="/notices/new" className="btn btn-primary whitespace-nowrap px-3.5 py-2 text-sm">
              ✏️ 공지 작성
            </Link>
          ) : undefined
        }
      />
      <OpenHashDetails />
      {failed ? (
        <LoadFailed what="공지사항" />
      ) : items.length === 0 ? (
        <EmptyState>아직 공지가 없어요.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {items.map((notice) => (
            <li key={notice.id}>
              <NoticeItem notice={notice} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
