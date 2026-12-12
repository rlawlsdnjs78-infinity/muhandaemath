import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";

import { OpenHashDetails } from "@/components/OpenHashDetails";
import { PageTitle } from "@/components/PageTitle";
import { EmptyState, LoadFailed } from "@/components/StatusMessages";
import { PostCard } from "@/components/yorijori/PostCard";
import { PostForm } from "@/components/yorijori/PostForm";
import { getPosts } from "@/lib/data/queries";
import { CATEGORY_STYLE, isPostCategory, POST_CATEGORIES, type PostCategory } from "@/lib/limits";

export const metadata: Metadata = { title: "요리조리" };

const PAGE_SIZE = 10;
const MAX_PAGE = 100;

function pageHref(category: PostCategory | undefined, page: number) {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/yorijori?${query}` : "/yorijori";
}

export default async function YorijoriPage({ searchParams }: PageProps<"/yorijori">) {
  await connection();
  const params = await searchParams;
  // 주소의 값도 정해진 값만 받아들여요.
  const category = isPostCategory(params.category) ? params.category : undefined;
  const rawPage = Number(typeof params.page === "string" ? params.page : "1");
  const page = Number.isInteger(rawPage) && rawPage >= 1 && rawPage <= MAX_PAGE ? rawPage : 1;

  const { items, failed, hasMore } = await getPosts({ category, page, pageSize: PAGE_SIZE });

  const filters: { label: string; value?: PostCategory; emoji: string }[] = [
    { label: "전체", emoji: "∞" },
    ...POST_CATEGORIES.map((value) => ({ label: value, value, emoji: CATEGORY_STYLE[value].emoji })),
  ];

  return (
    <>
      <PageTitle
        emoji="🔍"
        title="요리조리"
        description="수학 문제, 궁금한 점, 재미있는 아이디어를 올리고 요리조리 함께 살펴보는 탐구 게시판이에요."
      />

      <section className="mb-8">
        <PostForm />
      </section>

      <OpenHashDetails />

      <nav aria-label="분류별 보기" className="mb-4 flex flex-wrap gap-2">
        {filters.map((filter) => {
          const active = filter.value === category;
          return (
            <Link
              key={filter.label}
              href={pageHref(filter.value, 1)}
              aria-current={active ? "page" : undefined}
              className={`inline-flex items-center gap-1 rounded-full border-2 px-4 py-1.5 text-sm font-bold transition ${
                active ? "border-ink bg-amber-300 shadow-pop-sm" : "border-slate-300 bg-white hover:border-ink"
              }`}
            >
              <span aria-hidden="true">{filter.emoji}</span>
              {filter.label}
            </Link>
          );
        })}
      </nav>

      {failed ? (
        <LoadFailed what="글 목록" />
      ) : items.length === 0 ? (
        <EmptyState>
          {page > 1 ? "더 이상 글이 없어요." : "아직 글이 없어요. 첫 번째 탐구 글을 올려 보세요! ✨"}
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {items.map((post) => (
            <li key={post.id}>
              <PostCard post={post} />
            </li>
          ))}
        </ul>
      )}

      {(page > 1 || hasMore) && (
        <nav aria-label="페이지 이동" className="mt-6 flex items-center justify-center gap-3">
          {page > 1 ? (
            <Link href={pageHref(category, page - 1)} className="btn btn-white">
              ← 이전
            </Link>
          ) : (
            <span />
          )}
          <span className="font-bold tabular-nums">{page}쪽</span>
          {hasMore && page < MAX_PAGE ? (
            <Link href={pageHref(category, page + 1)} className="btn btn-white">
              다음 →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}
