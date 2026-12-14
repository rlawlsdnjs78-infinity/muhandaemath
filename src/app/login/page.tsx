import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { PageTitle } from "@/components/PageTitle";
import { safeNextPath } from "@/lib/auth-paths";
import { getMemberViewSafe } from "@/lib/members";

export const metadata: Metadata = { title: "로그인" };

const ERROR_MESSAGES: Record<string, string> = {
  cancelled: "로그인을 취소했어요. 다시 시도하려면 아래 버튼을 눌러 주세요.",
  failed: "로그인하지 못했어요. 잠시 후 다시 시도해 주세요.",
  unavailable: "지금은 로그인을 쓸 수 없어요. 잠시 후 다시 시도해 주세요.",
};

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="h-6 w-6 shrink-0">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  await connection();
  const params = await searchParams;
  const next = safeNextPath(params.next);

  // 이미 로그인했으면 돌아갈 화면으로 (닉네임을 아직 안 정했으면 내 계정 화면으로)
  const member = await getMemberViewSafe();
  if (member.status === "member") redirect(next);
  if (member.status === "pending") redirect(next === "/" ? "/account" : `/account?next=${encodeURIComponent(next)}`);

  const error = typeof params.error === "string" ? ERROR_MESSAGES[params.error] : undefined;
  const startHref = next === "/" ? "/auth/login" : `/auth/login?next=${encodeURIComponent(next)}`;

  return (
    <>
      <PageTitle emoji="🔑" title="로그인" description="구글 계정으로 로그인하고, 처음이면 닉네임을 정해 회원가입을 마쳐요." />

      <div className="mx-auto max-w-md space-y-5">
        {error && (
          <p role="alert" className="rounded-2xl border-2 border-rose-300 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
            {error}
          </p>
        )}

        <section className="card space-y-5 p-5 sm:p-6">
          {/* 로그인 처리 주소(서버)로 이동해야 해서 Link 대신 a를 써요. */}
          <a href={startHref} className="btn btn-white w-full py-3 text-base">
            <GoogleIcon />
            구글 계정으로 로그인
          </a>

          <ul className="space-y-2 text-sm text-slate-700">
            <li className="flex gap-2">
              <span aria-hidden="true">🆕</span>
              <span>처음이면 로그인한 뒤 닉네임을 정하면 회원가입이 끝나요.</span>
            </li>
            <li className="flex gap-2">
              <span aria-hidden="true">🙈</span>
              <span>사이트에는 내가 정한 닉네임만 보여요. 구글 이름·사진·이메일은 보이지 않아요.</span>
            </li>
            <li className="flex gap-2">
              <span aria-hidden="true">✨</span>
              <span>회원 닉네임은 다른 사람이 쓸 수 없고, 글과 게임 기록이 내 계정에 남아요.</span>
            </li>
            <li className="flex gap-2">
              <span aria-hidden="true">🏫</span>
              <span>학교·도서관 같은 공용 컴퓨터에서는 다 쓴 뒤 꼭 로그아웃해 주세요.</span>
            </li>
          </ul>
        </section>

        <p className="text-center text-sm text-slate-600">
          로그인하지 않아도 지금처럼 닉네임만으로 글을 쓰고 게임을 할 수 있어요.
        </p>
      </div>
    </>
  );
}
