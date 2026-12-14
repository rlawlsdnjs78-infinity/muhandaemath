"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { postJson } from "@/lib/client-api";
import { LIMITS } from "@/lib/limits";
import { saveNickname } from "@/lib/nickname-storage";

type Status = { kind: "idle" | "busy" | "done" | "error"; message: string };
const IDLE: Status = { kind: "idle", message: "" };

function StatusLine({ status }: { status: Status }) {
  if (status.kind === "error") {
    return (
      <p role="alert" className="animate-wiggle rounded-2xl bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700">
        {status.message}
      </p>
    );
  }
  if (status.kind === "done") {
    return (
      <p role="status" className="animate-pop rounded-2xl border-2 border-emerald-500 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-800">
        ✅ {status.message}
      </p>
    );
  }
  return null;
}

/**
 * 로그인 상태가 바뀐 뒤(가입·로그아웃·탈퇴)에는 페이지를 처음부터 다시 불러와요.
 * 머리글의 로그인 표시와, 미리 불러온 화면에 남아 있을 수 있는 회원 정보를 모두 새로 만들기 위해서예요.
 * (path는 이 사이트 안의 주소만 들어와요)
 */
function reloadAt(path: string): void {
  window.location.assign(new URL(path, window.location.origin).href);
}

function checkNickname(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length < LIMITS.nickname.min || trimmed.length > LIMITS.nickname.max) return null;
  return trimmed;
}

/* ─────────────────────────── 처음: 회원가입 마무리 (닉네임 + 안내 동의) ─────────────────────────── */

export function SignupForm({ next }: { next: string }) {
  const [nickname, setNickname] = useState("");
  const [agree, setAgree] = useState(false);
  const [status, setStatus] = useState<Status>(IDLE);
  const [cancelling, setCancelling] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = checkNickname(nickname);
    if (!name) {
      setStatus({ kind: "error", message: `닉네임은 ${LIMITS.nickname.min}~${LIMITS.nickname.max}자로 써 주세요.` });
      return;
    }
    if (!agree) {
      setStatus({ kind: "error", message: "선생님의 설명을 들었다면 체크해 주세요." });
      return;
    }
    setStatus({ kind: "busy", message: "" });
    const result = await postJson("/api/account", { action: "signup", nickname: name, agree: true });
    if (!result.ok) {
      setStatus({ kind: "error", message: result.message });
      return;
    }
    saveNickname(name);
    setStatus({ kind: "done", message: result.message });
    // 머리글의 로그인 표시까지 바뀌도록 페이지를 새로 불러와요.
    reloadAt(next);
  };

  const cancelSignup = async () => {
    setStatus({ kind: "busy", message: "" });
    const result = await postJson("/api/account", { action: "delete" });
    if (!result.ok) {
      setStatus({ kind: "error", message: result.message });
      return;
    }
    reloadAt("/");
  };

  const busy = status.kind === "busy";

  return (
    <form onSubmit={submit} className="card space-y-5 p-5 sm:p-6" noValidate>
      <div>
        <h2 className="text-xl font-black">✏️ 회원가입 마무리</h2>
        <p className="mt-1 text-sm text-slate-600">구글 로그인을 했어요! 사이트에서 쓸 닉네임을 정하고 안내에 체크하면 회원가입이 끝나요.</p>
      </div>

      <section aria-labelledby="signup-notice-title" className="space-y-2 rounded-2xl border-2 border-amber-400 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        <h3 id="signup-notice-title" className="font-black">
          📋 회원가입 안내
        </h3>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>저장되는 정보</strong>: 로그인 확인을 위해 구글 계정 정보(이메일 주소, 구글 이름·프로필 사진 주소)가
            로그인 서비스(Supabase)에 저장되고, 내가 정한 닉네임이 저장돼요.
          </li>
          <li>
            <strong>보이는 정보</strong>: 사이트에는 닉네임만 보여요. 구글 이름·사진·이메일은 다른 학생에게 보이지 않아요.
            선생님은 누가 어떤 닉네임을 쓰는지 알 수 있도록 회원의 닉네임과 구글 이메일을 볼 수 있어요.
          </li>
          <li>
            <strong>쓰는 곳</strong>: 로그인 확인, 내 글과 게임 기록을 내 닉네임으로 남기기.
          </li>
          <li>
            <strong>보관 기간</strong>: 탈퇴하면 계정과 닉네임이 바로 지워져요. 이미 올린 글과 기록은 닉네임과 함께 남아요.
            (지우고 싶으면 선생님께 말해 주세요)
          </li>
          <li>
            <strong>만 14세 미만</strong>이면 보호자에게 먼저 동의를 받은 뒤 가입해 주세요.
          </li>
        </ul>
      </section>

      <div>
        <label htmlFor="signup-nickname" className="mb-1 block text-sm font-bold">
          닉네임 <span className="font-normal text-slate-500">(1~{LIMITS.nickname.max}자, 실명 말고)</span>
        </label>
        <input
          id="signup-nickname"
          className="input"
          value={nickname}
          onChange={(event) => setNickname(event.target.value)}
          maxLength={LIMITS.nickname.max}
          placeholder="예) 피타고라스123"
          autoComplete="off"
          required
        />
        <p className="mt-1 text-xs text-slate-500">회원 닉네임은 다른 사람이 쓸 수 없어요. 나중에 바꿀 수도 있어요.</p>
      </div>

      <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border-2 border-slate-300 bg-white px-3.5 py-3 text-sm font-bold has-[:checked]:border-ink has-[:checked]:bg-violet-50">
        <input
          type="checkbox"
          checked={agree}
          onChange={(event) => setAgree(event.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-violet-600"
        />
        <span>선생님의 설명을 들었어요.</span>
      </label>

      <StatusLine status={status} />

      <div className="flex flex-col gap-3 sm:flex-row-reverse sm:items-center sm:justify-between">
        <button type="submit" className="btn btn-primary py-3" disabled={busy || status.kind === "done"}>
          {busy ? "저장 중…" : "🎉 가입 마치기"}
        </button>
        {cancelling ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-bold">구글 로그인 기록을 지우고 나갈까요?</span>
            <button type="button" className="btn btn-white px-3 py-1.5 text-sm" onClick={cancelSignup} disabled={busy}>
              네, 지워 주세요
            </button>
            <button type="button" className="btn btn-white px-3 py-1.5 text-sm" onClick={() => setCancelling(false)} disabled={busy}>
              아니요
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="text-sm font-bold text-slate-500 underline underline-offset-2"
            onClick={() => setCancelling(true)}
            disabled={busy}
          >
            가입하지 않을래요
          </button>
        )}
      </div>
    </form>
  );
}

/* ─────────────────────────── 회원: 닉네임 바꾸기 · 로그아웃 · 탈퇴 ─────────────────────────── */

export function AccountSettings({ nickname: currentNickname }: { nickname: string }) {
  const router = useRouter();
  const [nickname, setNickname] = useState(currentNickname);
  const [nicknameStatus, setNicknameStatus] = useState<Status>(IDLE);
  const [accountStatus, setAccountStatus] = useState<Status>(IDLE);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const changeNickname = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = checkNickname(nickname);
    if (!name) {
      setNicknameStatus({ kind: "error", message: `닉네임은 ${LIMITS.nickname.min}~${LIMITS.nickname.max}자로 써 주세요.` });
      return;
    }
    setNicknameStatus({ kind: "busy", message: "" });
    const result = await postJson("/api/account", { action: "nickname", nickname: name });
    if (!result.ok) {
      setNicknameStatus({ kind: "error", message: result.message });
      return;
    }
    saveNickname(name);
    setNicknameStatus({ kind: "done", message: result.message });
    router.refresh(); // 머리글의 닉네임도 바꿔요.
  };

  const logout = async () => {
    setAccountStatus({ kind: "busy", message: "" });
    const result = await postJson("/api/account", { action: "logout" });
    if (!result.ok) {
      setAccountStatus({ kind: "error", message: result.message });
      return;
    }
    reloadAt("/");
  };

  const deleteAccount = async () => {
    setAccountStatus({ kind: "busy", message: "" });
    const result = await postJson("/api/account", { action: "delete" });
    if (!result.ok) {
      setAccountStatus({ kind: "error", message: result.message });
      return;
    }
    reloadAt("/");
  };

  const accountBusy = accountStatus.kind === "busy";

  return (
    <div className="space-y-6">
      <form onSubmit={changeNickname} className="card space-y-4 p-5 sm:p-6" noValidate>
        <h2 className="text-xl font-black">👤 내 닉네임</h2>
        <div>
          <label htmlFor="account-nickname" className="mb-1 block text-sm font-bold">
            닉네임 <span className="font-normal text-slate-500">(1~{LIMITS.nickname.max}자)</span>
          </label>
          <div className="flex gap-2">
            <input
              id="account-nickname"
              className="input min-w-0 flex-1"
              value={nickname}
              onChange={(event) => {
                setNickname(event.target.value);
                if (nicknameStatus.kind !== "busy") setNicknameStatus(IDLE);
              }}
              maxLength={LIMITS.nickname.max}
              autoComplete="off"
              required
            />
            <button type="submit" className="btn btn-primary shrink-0" disabled={nicknameStatus.kind === "busy"}>
              {nicknameStatus.kind === "busy" ? "바꾸는 중…" : "바꾸기"}
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            바꾸면 지금까지 쓴 요리조리 글과 명예의 전당 기록의 닉네임도 함께 바뀌어요.
          </p>
        </div>
        <StatusLine status={nicknameStatus} />
      </form>

      <section className="card space-y-4 p-5 sm:p-6">
        <h2 className="text-xl font-black">🔐 로그인</h2>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-600">공용 컴퓨터라면 다 쓴 뒤 꼭 로그아웃해 주세요.</p>
          <button type="button" className="btn btn-white shrink-0" onClick={logout} disabled={accountBusy}>
            🚪 로그아웃
          </button>
        </div>

        <div className="border-t-2 border-dashed border-slate-200 pt-4">
          {confirmDelete ? (
            <div className="space-y-3 rounded-2xl border-2 border-rose-300 bg-rose-50 p-4 text-sm">
              <p className="font-bold text-rose-800">정말 탈퇴할까요?</p>
              <p className="text-rose-900">
                계정과 닉네임이 바로 지워지고 되돌릴 수 없어요. 이미 올린 글과 기록은 닉네임과 함께 남아요.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn border-rose-700 bg-rose-600 text-white"
                  onClick={deleteAccount}
                  disabled={accountBusy}
                >
                  {accountBusy ? "탈퇴하는 중…" : "네, 탈퇴할게요"}
                </button>
                <button type="button" className="btn btn-white" onClick={() => setConfirmDelete(false)} disabled={accountBusy}>
                  취소
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="text-sm font-bold text-slate-500 underline underline-offset-2"
              onClick={() => setConfirmDelete(true)}
            >
              회원 탈퇴
            </button>
          )}
        </div>
        <StatusLine status={accountStatus} />
      </section>
    </div>
  );
}
