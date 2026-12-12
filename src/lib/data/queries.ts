import "server-only";

import type { PostCategory } from "@/lib/limits";
import { selectFrom } from "@/lib/supabase/public-client";
import type { Notice, Post, ReadResult } from "@/lib/types";

/**
 * 서버 컴포넌트용 읽기 함수
 * 서버에서도 읽을 때는 비밀 키가 아닌 '읽기 전용' 연결을 써서,
 * RLS가 숨김 글을 항상 걸러 주도록 했어요.
 */

const NOTICE_COLUMNS = "id, title, content, is_pinned, created_at";
const POST_COLUMNS =
  "id, nickname, category, title, content, teacher_comment, teacher_commented_at, created_at";

export async function getNotices(limit = 100): Promise<ReadResult<Notice>> {
  const query = selectFrom("notices", NOTICE_COLUMNS);
  if (!query) return { items: [], failed: true };

  try {
    const { data, error } = await query
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) return { items: [], failed: true };
    return { items: (data ?? []) as unknown as Notice[], failed: false };
  } catch {
    return { items: [], failed: true };
  }
}

export async function getPosts(options: {
  category?: PostCategory;
  page?: number;
  pageSize?: number;
}): Promise<ReadResult<Post> & { hasMore: boolean }> {
  const pageSize = options.pageSize ?? 10;
  const page = Math.max(1, options.page ?? 1);
  const from = (page - 1) * pageSize;
  // 한 개 더 읽어서 다음 페이지가 있는지 확인
  const to = from + pageSize;

  let query = selectFrom("yorijori_posts", POST_COLUMNS);
  if (!query) return { items: [], failed: true, hasMore: false };

  try {
    if (options.category) query = query.eq("category", options.category);
    const { data, error } = await query.order("created_at", { ascending: false }).range(from, to);
    if (error) return { items: [], failed: true, hasMore: false };
    const rows = (data ?? []) as unknown as Post[];
    return { items: rows.slice(0, pageSize), failed: false, hasMore: rows.length > pageSize };
  } catch {
    return { items: [], failed: true, hasMore: false };
  }
}
