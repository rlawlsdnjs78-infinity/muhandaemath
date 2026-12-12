import { GENERIC_ERROR_MESSAGE } from "@/lib/limits";

/** 데이터를 못 불러왔을 때: 원인(DB 오류 등)은 숨기고 일반 문구만 보여 줘요. */
export function LoadFailed({ what }: { what: string }) {
  return (
    <p role="status" className="rounded-2xl border-2 border-dashed border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
      😵 {what}을(를) 불러오지 못했어요. {GENERIC_ERROR_MESSAGE}
    </p>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-2xl border-2 border-dashed border-slate-300 bg-white/70 px-4 py-6 text-center text-sm text-slate-500">
      {children}
    </p>
  );
}

export function PrivacyNotice({ className }: { className?: string }) {
  return (
    <p
      className={`flex items-start gap-2 rounded-2xl border-2 border-amber-400 bg-amber-50 px-3.5 py-2.5 text-sm font-semibold text-amber-900 ${className ?? ""}`}
    >
      <span aria-hidden="true">🔒</span>
      <span>
        실명이나 개인정보(전화번호, 주소, 학교·반·번호, SNS 아이디 등)를 쓰지 마세요. 닉네임만 사용해요.
      </span>
    </p>
  );
}
