"use client";

import { useEffect, useState } from "react";

import { EQUATION_LIVES, GAMES } from "@/lib/games";
import { makeEquationQuestion, OP_LABEL, type EquationQuestion, type Op } from "@/lib/games/equation";

import { GameIntro, GameOverCard } from "./GameFrame";
import { ScoreSubmit } from "./ScoreSubmit";

type Phase = "ready" | "playing" | "done";

const MAX_SCORE = GAMES.equation_fill.maxScore;

function label(value: string): string {
  return value in OP_LABEL ? OP_LABEL[value as Op] : value;
}

export function EquationFill({ onSaved }: { onSaved: () => void }) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [question, setQuestion] = useState<EquationQuestion | null>(null);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(EQUATION_LIVES);
  const [picked, setPicked] = useState<string | null>(null);

  const start = () => {
    setScore(0);
    setLives(EQUATION_LIVES);
    setPicked(null);
    setQuestion(makeEquationQuestion(0));
    setPhase("playing");
  };

  // 답을 고르면 잠깐 결과를 보여 준 뒤 다음 문제로
  useEffect(() => {
    if (picked === null || phase !== "playing") return;
    const timer = window.setTimeout(() => {
      if (lives <= 0 || score >= MAX_SCORE) {
        setPhase("done");
        return;
      }
      setQuestion(makeEquationQuestion(score));
      setPicked(null);
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [picked, phase, lives, score]);

  const choose = (choice: string) => {
    if (!question || picked !== null) return;
    setPicked(choice);
    if (choice === question.answer) setScore((value) => value + 1);
    else setLives((value) => value - 1);
  };

  if (phase === "ready") return <GameIntro game="equation_fill" onStart={start} />;

  if (phase === "done" || !question) {
    return (
      <GameOverCard
        title={score >= MAX_SCORE ? "🏅 만점 달성!" : "💔 게임 끝!"}
        summary={
          <>
            <strong className="text-4xl font-black text-violet-700">{score}</strong>
            <span className="ml-1 font-bold">문제 맞힘</span>
          </>
        }
        onRestart={start}
      >
        <ScoreSubmit game="equation_fill" score={score} onSaved={onSaved} />
      </GameOverCard>
    );
  }

  const isAnswered = picked !== null;
  const isCorrect = picked === question.answer;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-sm font-bold">
        <span className="chip border-emerald-400 bg-emerald-100 text-emerald-800">{question.level}단계</span>
        <span aria-label={`남은 목숨 ${lives}개`} className="text-lg tracking-wider">
          {Array.from({ length: EQUATION_LIVES }, (_, index) => (index < lives ? "❤️" : "🤍")).join("")}
        </span>
        <span className="chip border-violet-400 bg-violet-100 text-violet-800">✅ {score}</span>
      </div>

      <div
        className={`rounded-3xl border-2 border-ink px-3 py-6 transition-colors ${
          !isAnswered ? "bg-emerald-50" : isCorrect ? "bg-emerald-100" : "bg-rose-100"
        }`}
      >
        <p className="sr-only">빈칸에 들어갈 알맞은 것을 고르세요.</p>
        <div className="flex flex-wrap items-center justify-center gap-1.5 text-3xl font-black sm:gap-2 sm:text-4xl">
          {question.tokens.map((token, index) => {
            const isBlank = index === question.blankIndex;
            const text = token.kind === "op" ? OP_LABEL[token.value] : String(token.value);
            if (isBlank) {
              return (
                <span
                  key={index}
                  className={`inline-flex min-w-[2.2ch] items-center justify-center rounded-xl border-2 border-dashed px-2 py-0.5 ${
                    !isAnswered
                      ? "animate-pulse border-violet-500 bg-white text-violet-500"
                      : isCorrect
                        ? "border-emerald-600 bg-emerald-200 text-emerald-800"
                        : "border-rose-500 bg-rose-200 text-rose-700"
                  }`}
                >
                  {isAnswered ? label(question.answer) : "?"}
                </span>
              );
            }
            return (
              <span key={index} className={token.kind === "op" ? "text-pink-600" : ""}>
                {text}
              </span>
            );
          })}
          <span className="text-slate-500">=</span>
          <span>{question.result}</span>
        </div>
        <p aria-live="polite" className="mt-3 h-6 text-center text-sm font-bold">
          {isAnswered &&
            (isCorrect ? (
              <span className="text-emerald-700">정답이에요! 🎉</span>
            ) : (
              <span className="text-rose-600">
                아쉬워요! 정답은 {label(question.answer)}
              </span>
            ))}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {question.choices.map((choice) => {
          const showCorrect = isAnswered && choice === question.answer;
          const showWrong = isAnswered && choice === picked && !isCorrect;
          return (
            <button
              key={choice}
              type="button"
              onClick={() => choose(choice)}
              disabled={isAnswered}
              className={`h-16 rounded-2xl border-2 border-ink text-3xl font-black shadow-pop-sm transition active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${
                showCorrect ? "bg-emerald-300" : showWrong ? "animate-wiggle bg-rose-300" : "bg-white hover:bg-violet-50"
              } disabled:cursor-default`}
            >
              {label(choice)}
            </button>
          );
        })}
      </div>

      {question.level >= 3 && (
        <p className="text-center text-xs text-slate-500">💡 곱셈(×)과 나눗셈(÷)을 덧셈·뺄셈보다 먼저 계산해요!</p>
      )}
    </div>
  );
}
