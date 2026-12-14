import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { PageTitle } from "@/components/PageTitle";
import { formatDate } from "@/lib/format";
import { getMember } from "@/lib/members";
import { isTeacher, listMembers } from "@/lib/teacher";

// 탭 제목도 일반적인 것으로 둬요. (선생님이 아닐 때 '찾을 수 없음' 화면의 제목으로 이 화면이 있다는 걸 알리지 않게)
export const metadata: Metadata = { title: "내 계정", robots: { index: false, follow: false } };

/**
 * 선생님 전용: 회원 닉네임 ↔ 구글 이메일 목록 (/account/members)
 * 선생님 계정(TEACHER_EMAILS)이 아니면 이 화면이 있다는 것도 알리지 않고 '찾을 수 없음'을 보여 줘요.
 */
export default async function MembersPage() {
  await connection();

  // 오류가 나면 error.tsx가 일반 안내 문구만 보여 줘요.
  const member = await getMember();
  if (!(await isTeacher(member))) notFound();

  const members = await listMembers();
  const signedUp = members.filter((row) => row.nickname !== null).length;

  return (
    <>
      <PageTitle
        emoji="🧑‍🏫"
        title="회원 관리"
        description="선생님만 볼 수 있어요. 학생이 어떤 구글 계정으로 가입했는지 확인할 수 있어요."
      />

      <div className="card space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold text-slate-600">
            회원 {signedUp}명{members.length > signedUp ? ` · 가입 중 ${members.length - signedUp}명` : ""}
          </p>
          <Link href="/account" className="text-sm font-bold text-violet-700 underline underline-offset-2">
            ← 내 계정
          </Link>
        </div>

        <p className="rounded-2xl border-2 border-amber-400 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-950">
          🔒 학생들의 이메일이에요. 화면을 다른 사람에게 보여 주거나 공유하지 않도록 주의해 주세요.
        </p>

        {members.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">아직 가입한 회원이 없어요.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <thead>
                <tr className="border-b-2 border-ink">
                  <th scope="col" className="px-2 py-2 font-black">닉네임</th>
                  <th scope="col" className="px-2 py-2 font-black">구글 이메일</th>
                  <th scope="col" className="px-2 py-2 font-black">가입일</th>
                  <th scope="col" className="px-2 py-2 font-black">최근 로그인</th>
                </tr>
              </thead>
              <tbody>
                {members.map((row) => (
                  <tr key={`${row.email}-${row.joinedAt}`} className="border-b border-slate-200 last:border-0">
                    <td className="px-2 py-2 font-bold">
                      {row.nickname ?? <span className="font-normal text-slate-400">(가입 중)</span>}
                    </td>
                    <td className="break-all px-2 py-2">{row.email || "-"}</td>
                    <td className="whitespace-nowrap px-2 py-2 text-slate-600">{formatDate(row.joinedAt)}</td>
                    <td className="whitespace-nowrap px-2 py-2 text-slate-600">
                      {row.lastSignInAt ? formatDate(row.lastSignInAt) : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="text-xs text-slate-500">
          닉네임 바꾸기·회원 지우기는 Supabase 대시보드에서 할 수 있어요. (README의 운영 안내 참고)
        </p>
      </div>
    </>
  );
}
