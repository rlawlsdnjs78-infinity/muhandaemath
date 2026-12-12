"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { GAMES, PRIME_FACTOR_SECONDS, PRIME_FACTOR_SKIP_PENALTY } from "@/lib/games";
import {
  checkFactorization,
  factorHint,
  formatFactorization,
  makeFactorQuestion,
  primeFactorLevel,
  type FactorQuestion,
} from "@/lib/games/prime-factor";

import { FactorInputPreview, FactorPad } from "./FactorPad";
import { GameIntro, GameOverCard } from "./GameFrame";
import { ScoreSubmit } from "./ScoreSubmit";

type Phase = "ready" | "playing" | "done";
type Feedback = { kind: "correct" | "wrong" | "skip"; text: string; id: number } | null;

const MAX_SCORE = GAMES.prime_factor.maxScore;

export function PrimeFactor({ onSaved }: { onSaved: () => void }) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [question, setQuestion] = useState<FactorQuestion | null>(null);
  const [input, setInput] = useState("");
  const [solved, setSolved] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [skipped, setSkipped] = useState(0);
  const [remainingMs, setRemainingMs] = useState(PRIME_FACTOR_SECONDS * 1000);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const endAtRef = useRef(0);

  const start = () => {
    endAtRef.current = Date.now() + PRIME_FACTOR_SECONDS * 1000;
    setSolved(0);
    setWrong(0);
    setSkipped(0);
    setInput("");
    setFeedback(null);
    setRemainingMs(PRIME_FACTOR_SECONDS * 1000);
    setQuestion(makeFactorQuestion(1));
    setPhase("playing");
  };

  // 남은 시간 (실제 시계 기준이라 탭을 옮겨도 정확해요)
  useEffect(() => {
    if (phase !== "playing") return;
    const timer = window.setInterval(() => {
      const left = endAtRef.current - Date.now();
      if (left <= 0) {
        setRemainingMs(0);
        setPhase("done");
      } else {
        setRemainingMs(left);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [phase]);

  // 정답·오답 표시는 잠깐만
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), feedback.kind === "wrong" ? 2200 : 1400);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const nextQuestion = useCallback((solvedCount: number, previous: number) => {
    setQuestion(makeFactorQuestion(primeFactorLevel(solvedCount), previous));
    setInput("");
  }, []);

  const submit = useCallback(() => {
    if (phase !== "playing" || !question || input === "") return;
    const check = checkFactorization(question.n, input);

    if (!check.ok) {
      setWrong((count) => count + 1);
      // 틀려도 지우지 않고 고칠 수 있게 남겨 둬요.
      setFeedback({ kind: "wrong", text: factorHint(question.n, check), id: Date.now() });
      return;
    }

    const nextSolved = solved + 1;
    setSolved(nextSolved);
    setFeedback({
      kind: "correct",
      text: `정답! ${question.n} = ${formatFactorization(question.factors)}`,
      id: Date.now(),
    });
    if (nextSolved >= MAX_SCORE) {
      setPhase("done");
      return;
    }
    nextQuestion(nextSolved, question.n);
  }, [input, nextQuestion, phase, question, solved]);

  const skip = () => {
    if (phase !== "playing" || !question) return;
    endAtRef.current -= PRIME_FACTOR_SKIP_PENALTY * 1000;
    setSkipped((count) => count + 1);
    setFeedback({
      kind: "skip",
      text: `건너뛰었어요 (-${PRIME_FACTOR_SKIP_PENALTY}초) · ${question.n} = ${formatFactorization(question.factors)}`,
      id: Date.now(),
    });
    nextQuestion(solved, question.n);
  };

  if (phase === "ready") {
    return <GameIntro game="prime_factor" onStart={start} />;
  }

  if (phase === "done") {
    return (
      <GameOverCard
        title="⏰ 시간 끝!"
        summary={
          <>
            <strong className="text-4xl font-black text-violet-700">{solved}</strong>
            <span className="ml-1 font-bold">개 소인수분해 성공</span>
            <span className="mt-1 block text-sm text-slate-600">
              틀린 답 {wrong}번 · 건너뛰기 {skipped}번
            </span>
          </>
        }
        onRestart={start}
      >
        <ScoreSubmit game="prime_factor" score={solved} onSaved={onSaved} />
      </GameOverCard>
    );
  }

  const seconds = Math.ceil(remainingMs / 1000);
  const percent = Math.max(0, (remainingMs / (PRIME_FACTOR_SECONDS * 1000)) * 100);
  const feedbackColor =
    feedback?.kind === "correct" ? "bg-emerald-100" : feedback?.kind === "wrong" ? "bg-rose-100" : "bg-amber-50";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 text-sm font-bold">
        <span className="chip border-violet-400 bg-violet-100 text-violet-800">{primeFactorLevel(solved)}단계</span>
        <span aria-live="off" className={seconds <= 10 ? "text-rose-600" : ""}>
          ⏱ {seconds}초
        </span>
        <span className="chip border-emerald-400 bg-emerald-100 text-emerald-800">✅ {solved}</span>
      </div>

      <div className="h-3 overflow-hidden rounded-full border-2 border-ink bg-white" aria-hidden="true">
        <div
          className={`h-full transition-[width] duration-100 ${seconds <= 10 ? "bg-rose-400" : "bg-amber-300"}`}
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className={`rounded-3xl border-2 border-ink px-4 py-5 text-center transition-colors ${feedbackColor}`}>
        <p className="text-sm font-bold text-slate-600">이 수를 소수들의 곱으로 나타내요</p>
        <p className="mt-1 text-5xl font-black tabular-nums sm:text-6xl" aria-label={`문제: ${question?.n}`}>
          {question?.n}
        </p>
        <p
          className="mt-3 min-h-[2.75rem] break-all rounded-xl border-b-4 border-violet-400 bg-white/70 px-2 py-1 text-3xl font-black tabular-nums text-violet-700"
          aria-label={`내 답: ${input || "비어 있음"}`}
        >
          = <FactorInputPreview value={input} />
        </p>
        <p aria-live="polite" className="mt-3 min-h-[1.5rem] text-sm font-bold">
          {feedback && (
            <span
              key={feedback.id}
              className={`inline-block animate-pop ${
                feedback.kind === "correct" ? "text-emerald-700" : feedback.kind === "wrong" ? "text-rose-600" : "text-slate-600"
              }`}
            >
              {feedback.text}
            </span>
          )}
        </p>
      </div>

      <FactorPad value={input} onChange={setInput} onSubmit={submit} />

      <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
        <span>예: 12 = 2×2×3 또는 2^2×3</span>
        <button type="button" className="btn btn-white px-3 py-1.5 text-sm" onClick={skip}>
          ⏭ 건너뛰기 (-{PRIME_FACTOR_SKIP_PENALTY}초)
        </button>
      </div>
    </div>
  );
}
