import type { GameId } from "./games";
import type { PostCategory } from "./limits";

/** 방문자에게 보여 주는 컬럼만 담았어요. (숨김 여부 등 관리용 컬럼은 읽지 않아요) */

export type Notice = {
  id: number;
  title: string;
  content: string;
  is_pinned: boolean;
  created_at: string;
};

export type ScoreEntry = {
  id: number;
  nickname: string;
  score: number;
  created_at: string;
};

export type Leaderboards = Record<GameId, ScoreEntry[]>;

export type Post = {
  id: number;
  nickname: string;
  category: PostCategory;
  title: string;
  content: string;
  teacher_comment: string | null;
  teacher_commented_at: string | null;
  created_at: string;
};

/** 읽기 결과: 실패해도 화면은 일반 안내 문구만 보여 주도록 failed 플래그만 전달해요. */
export type ReadResult<T> = { items: T[]; failed: boolean };
