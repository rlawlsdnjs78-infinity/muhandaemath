"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { GAMES, SPEED_QUIZ_SECONDS } from "@/lib/games";
import { makeSpeedQuestion, speedLevel, type SpeedQuestion } from "@/lib/games/speed-quiz";

import { GameIntro, GameOverCard } from "./GameFrame";
import { NumberPad } from "./NumberPad";
import { ScoreSubmit } from "./ScoreSubmit";

type Phase = "ready" | "playing" | "done";
type Feedback = { kind: "correct" | "wrong"; text: string; id: number } | null;

const MAX_SCORE = GAMES.speed_quiz.maxScore;

export function SpeedQuiz({ onSaved }: { onSaved: () => void }) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [question, setQuestion] = useState<SpeedQuestion | null>(null);
  const [input, setInput] = useState("");
  const [correct, setCorrect] = useState(0);
  const [tried, setTried] = useState(0);
  const [remainingMs, setRemainingMs] = useState(SPEED_QUIZ_SECONDS * 1000);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const endAtRef = useRef(0);

  const start = () => {
    endAtRef.current = Date.now() + SPEED_QUIZ_SECONDS * 1000;
    setCorrect(0);
    setTried(0);
    setInput("");
    setFeedback(null);
    setRemainingMs(SPEED_QUIZ_SECONDS * 1000);
    setQuestion(makeSpeedQuestion(1));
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

  // 정답/오답 표시는 잠깐만
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 900);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const submit = useCallback(() => {
    if (phase !== "playing" || !question || input === "") return;
    const isCorrect = Number(input) === question.answer;
    const nextCorrect = isCorrect ? correct + 1 : correct;

    setTried((count) => count + 1);
    setFeedback(
      isCorrect
        ? { kind: "correct", text: "정답! +1", id: Date.now() }
        : { kind: "wrong", text: `아쉬워요! ${question.text} = ${question.answer}`, id: Date.now() },
    );
    setCorrect(nextCorrect);
    setInput("");

    if (nextCorrect >= MAX_SCORE) {
      setPhase("done");
      return;
    }

    // 같은 문제가 연달아 나오지 않게
    let next = makeSpeedQuestion(speedLevel(nextCorrect));
    for (let i = 0; i < 5 && next.text === question.text; i += 1) {
      next = makeSpeedQuestion(speedLevel(nextCorrect));
    }
    setQuestion(next);
  }, [correct, input, phase, question]);

  if (phase === "ready") {
    return <GameIntro game="speed_quiz" onStart={start} />;
  }

  if (phase === "done") {
    const accuracy = tried > 0 ? Math.round((correct / tried) * 100) : 0;
    return (
      <GameOverCard
        title="⏰ 시간 끝!"
        summary={
          <>
            <strong className="text-4xl font-black text-violet-700">{correct}</strong>
            <span className="ml-1 font-bold">문제 맞힘</span>
            <span className="mt-1 block text-sm text-slate-600">
              {tried}문제 도전 · 정확도 {accuracy}%
            </span>
          </>
        }
        onRestart={start}
      >
        <ScoreSubmit game="speed_quiz" score={correct} onSaved={onSaved} />
      </GameOverCard>
    );
  }

  const seconds = Math.ceil(remainingMs / 1000);
  const percent = (remainingMs / (SPEED_QUIZ_SECONDS * 1000)) * 100;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 text-sm font-bold">
        <span className="chip border-violet-400 bg-violet-100 text-violet-800">
          {speedLevel(correct)}단계
        </span>
        <span aria-live="off" className={seconds <= 10 ? "text-rose-600" : ""}>
          ⏱ {seconds}초
        </span>
        <span className="chip border-emerald-400 bg-emerald-100 text-emerald-800">✅ {correct}</span>
      </div>

      <div className="h-3 overflow-hidden rounded-full border-2 border-ink bg-white" aria-hidden="true">
        <div
          className={`h-full transition-[width] duration-100 ${seconds <= 10 ? "bg-rose-400" : "bg-amber-300"}`}
          style={{ width: `${percent}%` }}
        />
      </div>

      <div
        className={`rounded-3xl border-2 border-ink px-4 py-6 text-center transition-colors ${
          feedback?.kind === "correct" ? "bg-emerald-100" : feedback?.kind === "wrong" ? "bg-rose-100" : "bg-amber-50"
        }`}
      >
        <p className="text-4xl font-black tabular-nums sm:text-5xl">
          {question?.text} = <span className="inline-block min-w-[3ch] rounded-xl border-b-4 border-violet-400 text-violet-700">{input || "?"}</span>
        </p>
        <p aria-live="polite" className="mt-3 h-6 text-sm font-bold">
          {feedback && (
            <span key={feedback.id} className={`inline-block animate-pop ${feedback.kind === "correct" ? "text-emerald-700" : "text-rose-600"}`}>
              {feedback.text}
            </span>
          )}
        </p>
      </div>

      <NumberPad value={input} onChange={setInput} onSubmit={submit} maxLength={4} />
    </div>
  );
}
