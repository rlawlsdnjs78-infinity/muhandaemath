import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { AccountSettings, SignupForm } from "@/components/account/AccountForms";
import { PageTitle } from "@/components/PageTitle";
import { loginHref, safeNextPath } from "@/lib/auth-paths";
import { nicknameFromEmail } from "@/lib/auto-nickname";
import { getMember, getMemberEmail } from "@/lib/members";

export const metadata: Metadata = { title: "내 계정" };

export default async function AccountPage({ searchParams }: PageProps<"/account">) {
  await connection();
  const params = await searchParams;
  const next = safeNextPath(params.next);

  // 오류가 나면 error.tsx가 일반 안내 문구만 보여 줘요.
  const member = await getMember();
  if (member.status === "guest") redirect(loginHref(next === "/" ? "/account" : next));

  if (member.status === "pending") {
    const suggestedNickname = nicknameFromEmail(await getMemberEmail(member.userId));
    return (
      <>
        <PageTitle emoji="🎉" title="회원가입" description="거의 다 됐어요! 안내를 확인하고 체크하면 끝나요." />
        <div className="mx-auto max-w-xl">
          <SignupForm next={next} suggestedNickname={suggestedNickname} />
        </div>
      </>
    );
  }

  return (
    <>
      <PageTitle emoji="👤" title="내 계정" description="닉네임을 바꾸거나 로그아웃할 수 있어요." />
      <div className="mx-auto max-w-xl">
        <AccountSettings nickname={member.nickname} />
      </div>
    </>
  );
}
