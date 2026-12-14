import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { AccountSettings, SignupForm } from "@/components/account/AccountForms";
import { PageTitle } from "@/components/PageTitle";
import { loginHref, safeNextPath } from "@/lib/auth-paths";
import { getMember } from "@/lib/members";
import { isTeacher } from "@/lib/teacher";

export const metadata: Metadata = { title: "내 계정" };

export default async function AccountPage({ searchParams }: PageProps<"/account">) {
  await connection();
  const params = await searchParams;
  const next = safeNextPath(params.next);

  // 오류가 나면 error.tsx가 일반 안내 문구만 보여 줘요.
  const member = await getMember();
  if (member.status === "guest") redirect(loginHref(next === "/" ? "/account" : next));

  if (member.status === "pending") {
    return (
      <>
        <PageTitle emoji="🎉" title="회원가입" description="거의 다 됐어요! 닉네임을 정하고 안내에 체크하면 끝나요." />
        <div className="mx-auto max-w-xl">
          <SignupForm next={next} />
        </div>
      </>
    );
  }

  const teacher = await isTeacher(member);

  return (
    <>
      <PageTitle emoji="👤" title="내 계정" description="닉네임을 바꾸거나 로그아웃할 수 있어요." />
      <div className="mx-auto max-w-xl space-y-4">
        {teacher && (
          <Link
            href="/account/members"
            className="card flex items-center justify-between gap-3 p-4 font-black hover:bg-violet-50 sm:p-5"
          >
            <span>🧑‍🏫 회원 관리 (선생님 전용)</span>
            <span aria-hidden="true">→</span>
          </Link>
        )}
        <AccountSettings nickname={member.nickname} />
      </div>
    </>
  );
}
