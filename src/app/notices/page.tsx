import type { Metadata } from "next";
import { connection } from "next/server";

import { NoticeItem } from "@/components/NoticeItem";
import { OpenHashDetails } from "@/components/OpenHashDetails";
import { PageTitle } from "@/components/PageTitle";
import { EmptyState, LoadFailed } from "@/components/StatusMessages";
import { getNotices } from "@/lib/data/queries";

export const metadata: Metadata = { title: "공지사항" };

export default async function NoticesPage() {
  await connection();
  // 중요 공지(📌)가 맨 위, 그다음 최신순
  const { items, failed } = await getNotices();

  return (
    <>
      <PageTitle emoji="📢" title="공지사항" description="선생님이 알려 주는 소식이에요. 제목을 누르면 내용이 펼쳐져요." />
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
