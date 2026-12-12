"use client";

import { useCallback, useState } from "react";

import { NUMBER_GUESS_MAX, numberGuessScore } from "@/lib/games";

import { GameIntro, GameOverCard } from "./GameFrame";
import { NumberPad } from "./NumberPad";
import { ScoreSubmit } from "./ScoreSubmit";

type Phase = "ready" | "playing" | "done";
type Guess = { value: number; hint: "up" | "down" | "correct" };

export function NumberGuess({ onSaved }: { onSaved: () => void }) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [secret, setSecret] = useState(0);
  const [input, setInput] = useState("");
  const [guesses, setGuesses] = useState<Guess[]>([]);
  const [low, setLow] = useState(1);
  const [high, setHigh] = useState(NUMBER_GUESS_MAX);
  const [warning, setWarning] = useState("");

  const start = () => {
    setSecret(Math.floor(Math.random() * NUMBER_GUESS_MAX) + 1);
    setInput("");
    setGuesses([]);
    setLow(1);
    setHigh(NUMBER_GUESS_MAX);
    setWarning("");
    setPhase("playing");
  };

  const submit = useCallback(() => {
    if (phase !== "playing" || input === "") return;
    const value = Number(input);
    setInput("");
    if (!Number.isInteger(value) || value < 1 || value > NUMBER_GUESS_MAX) {
      setWarning(`1부터 ${NUMBER_GUESS_MAX} 사이의 숫자를 입력해요.`);
      return;
    }
    setWarning("");

    if (value === secret) {
      setGuesses((list) => [{ value, hint: "correct" }, ...list]);
      setPhase("done");
      return;
    }
    if (value < secret) {
      setGuesses((list) => [{ value, hint: "up" }, ...list]);
      setLow((current) => Math.max(current, value + 1));
    } else {
      setGuesses((list) => [{ value, hint: "down" }, ...list]);
      setHigh((current) => Math.min(current, value - 1));
    }
  }, [input, phase, secret]);

  if (phase === "ready") return <GameIntro game="number_guess" onStart={start} />;

  const attempts = guesses.length;

  if (phase === "done") {
    const score = numberGuessScore(attempts);
    return (
      <GameOverCard
        title="🎉 정답이에요!"
        summary={
          <>
            <span className="block text-sm font-bold text-slate-600">비밀 숫자는 {secret}</span>
            <strong className="text-4xl font-black text-violet-700">{attempts}번</strong>
            <span className="ml-1 font-bold">만에 맞혔어요</span>
            <span className="mt-1 block text-lg font-black text-pink-600">점수 {score}점</span>
          </>
        }
        onRestart={start}
      >
        <ScoreSubmit game="number_guess" score={score} onSaved={onSaved} />
      </GameOverCard>
    );
  }

  const last = guesses[0];
  const lowPercent = ((low - 1) / NUMBER_GUESS_MAX) * 100;
  const widthPercent = ((high - low + 1) / NUMBER_GUESS_MAX) * 100;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-sm font-bold">
        <span className="chip border-sky-400 bg-sky-100 text-sky-800">🎯 {attempts}번 시도</span>
        <span className="chip border-pink-400 bg-pink-100 text-pink-800">
          지금 맞히면 {numberGuessScore(attempts + 1)}점
        </span>
      </div>

      <div className="rounded-3xl border-2 border-ink bg-sky-50 px-4 py-5 text-center">
        <p className="text-sm font-bold text-slate-600">비밀 숫자는 1 ~ {NUMBER_GUESS_MAX} 사이!</p>
        <p className="my-2 text-5xl font-black tabular-nums text-sky-700">{input || "?"}</p>
        <p aria-live="polite" className="min-h-7 text-lg font-black">
          {warning ? (
            <span className="text-rose-600">{warning}</span>
          ) : last ? (
            <span key={attempts} className="inline-block animate-pop">
              {last.value}보다 {last.hint === "up" ? "더 커요 ⬆️" : "더 작아요 ⬇️"}
            </span>
          ) : (
            <span className="text-slate-500">숫자를 골라 보세요</span>
          )}
        </p>

        {/* 가능한 범위를 막대로 보여 줘요 */}
        <div className="mt-3" aria-label={`가능한 범위 ${low}부터 ${high}까지`}>
          <div className="relative h-4 overflow-hidden rounded-full border-2 border-ink bg-white">
            <div
              className="absolute inset-y-0 bg-sky-300 transition-all"
              style={{ left: `${lowPercent}%`, width: `${widthPercent}%` }}
            />
          </div>
          <p className="mt-1 text-xs font-bold text-slate-600">
            가능한 범위: {low} ~ {high}
          </p>
        </div>
      </div>

      <NumberPad value={input} onChange={setInput} onSubmit={submit} maxLength={3} />

      {guesses.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-bold text-slate-500">내가 말한 숫자</p>
          <ul className="flex flex-wrap gap-1.5">
            {[...guesses].reverse().map((guess, index) => (
              <li key={index} className="chip border-slate-300 bg-white text-slate-700">
                {guess.value} {guess.hint === "up" ? "⬆️" : "⬇️"}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-center text-xs text-slate-500">💡 힌트: 범위를 반씩 나누면(이진 탐색) 7번 안에 꼭 맞힐 수 있어요!</p>
    </div>
  );
}
