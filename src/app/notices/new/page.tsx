import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { NoticeForm } from "@/components/NoticeForm";
import { PageTitle } from "@/components/PageTitle";
import { getMember } from "@/lib/members";
import { isTeacher } from "@/lib/teacher";

export const metadata: Metadata = { title: "공지사항", robots: { index: false, follow: false } };

/** 선생님 전용: 공지 작성 (/notices/new). 선생님이 아니면 '찾을 수 없음' */
export default async function NewNoticePage() {
  await connection();
  // 오류가 나면 error.tsx가 일반 안내 문구만 보여 줘요.
  if (!(await isTeacher(await getMember()))) notFound();

  return (
    <>
      <PageTitle emoji="✏️" title="공지 작성" description="올리면 공지사항과 홈 화면에 바로 보여요." />
      <div className="mx-auto max-w-2xl">
        <NoticeForm />
      </div>
    </>
  );
}
