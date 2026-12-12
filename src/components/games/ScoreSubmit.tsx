"use client";

import { useState } from "react";

import { Honeypot } from "@/components/Honeypot";
import { postJson } from "@/lib/client-api";
import { GAMES, isValidScore, type SubmittableGameId } from "@/lib/games";
import { LIMITS } from "@/lib/limits";
import { readSavedNickname, saveNickname } from "@/lib/nickname-storage";

type Status = "idle" | "saving" | "saved" | "error";

/** 게임이 끝나면 닉네임을 입력해 명예의 전당에 점수를 저장해요. */
export function ScoreSubmit({
  game,
  score,
  onSaved,
}: {
  game: SubmittableGameId;
  score: number;
  onSaved: () => void;
}) {
  // 게임이 끝난 뒤에만 브라우저에서 그려지는 컴포넌트라 바로 읽어도 안전해요.
  const [nickname, setNickname] = useState(readSavedNickname);
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");

  if (!isValidScore(game, score)) {
    return (
      <p className="rounded-2xl bg-slate-100 px-4 py-3 text-center text-sm text-slate-600">
        {GAMES[game].minScore}
        {GAMES[game].unit} 이상이면 명예의 전당에 기록을 남길 수 있어요. 다시 도전해 볼까요?
      </p>
    );
  }

  if (status === "saved") {
    return (
      <p role="status" className="animate-pop rounded-2xl border-2 border-emerald-500 bg-emerald-50 px-4 py-3 text-center font-bold text-emerald-800">
        🏆 {message}
      </p>
    );
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = nickname.trim();
    if (trimmed.length < LIMITS.nickname.min || trimmed.length > LIMITS.nickname.max) {
      setStatus("error");
      setMessage(`닉네임은 ${LIMITS.nickname.min}~${LIMITS.nickname.max}자로 써 주세요.`);
      return;
    }

    setStatus("saving");
    const result = await postJson("/api/scores", { game, nickname: trimmed, score, website });
    if (result.ok) {
      saveNickname(trimmed);
      setStatus("saved");
      setMessage(result.message);
      onSaved();
    } else {
      setStatus("error");
      setMessage(result.message);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="relative space-y-2 rounded-2xl border-2 border-dashed border-violet-300 bg-violet-50 p-4" noValidate>
      <label htmlFor={`nickname-${game}`} className="block text-sm font-bold">
        🏆 명예의 전당에 기록 남기기
      </label>
      <div className="flex gap-2">
        <input
          id={`nickname-${game}`}
          className="input min-w-0 flex-1"
          value={nickname}
          onChange={(event) => setNickname(event.target.value)}
          maxLength={LIMITS.nickname.max}
          placeholder="닉네임 (1~12자)"
          autoComplete="off"
          required
        />
        <button type="submit" className="btn btn-primary shrink-0" disabled={status === "saving"}>
          {status === "saving" ? "저장 중…" : "저장"}
        </button>
      </div>
      <Honeypot value={website} onChange={setWebsite} />
      <p className="text-xs text-slate-600">실명 말고 닉네임을 써 주세요. 점수는 10초에 한 번만 저장할 수 있어요.</p>
      {status === "error" && (
        <p role="alert" className="animate-wiggle text-sm font-bold text-rose-600">
          {message}
        </p>
      )}
    </form>
  );
}
