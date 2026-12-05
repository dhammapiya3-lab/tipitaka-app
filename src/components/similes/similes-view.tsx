"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchSimiles, fetchSuttaIndex, type Similes } from "@/lib/content";
import { suttaHref, suttaLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { SuttaIndexEntry } from "@/types";
import { initialOf, simileShape } from "./simile-text";

/** 경 제목 — 이름이 번호와 같으면(제목이 따로 없는 경) 비워 둔다 */
function titleOf(s: SuttaIndexEntry | undefined, id: string): string {
  if (!s) return "";
  const t = s.nameKo ?? s.name;
  return t.toUpperCase() === suttaLabel(id).toUpperCase() ? "" : t;
}

/**
 * 비유 색인 — Access to Insight 의 Index of Similes(사람이 정리한 색인)를 가나다순으로.
 * 비유마다 그 비유의 모습 · 가리키는 뜻 · 나오는 경. ?s=<비유> 이면 그 비유로 내려가 표시한다.
 */
export function SimilesView() {
  const params = useSearchParams();
  const selected = params.get("s") ?? "";
  const [query, setQuery] = useState("");
  const [data, setData] = useState<
    | { similes: Similes; index: Map<string, SuttaIndexEntry> }
    | "error"
    | null
  >(null);
  useEffect(() => {
    let alive = true;
    Promise.all([fetchSimiles(), fetchSuttaIndex()]).then(
      ([similes, index]) =>
        alive &&
        setData({ similes, index: new Map(index.map((s) => [s.id, s])) }),
      () => alive && setData("error"),
    );
    return () => {
      alive = false;
    };
  }, []);

  const groups = useMemo(() => {
    if (!data || data === "error") return [];
    const q = query.trim().toLowerCase();
    const list = [...data.similes.similes]
      .sort((a, b) => a.ko.localeCompare(b.ko, "ko"))
      .filter(
        (s) =>
          !q ||
          s.ko.includes(q) ||
          s.en.toLowerCase().includes(q) ||
          s.items.some(
            (i) =>
              i.v.includes(q) ||
              i.m.includes(q) ||
              i.me.toLowerCase().includes(q) ||
              i.ref.toLowerCase().includes(q),
          ),
      );
    const out: { initial: string; similes: typeof list }[] = [];
    for (const s of list) {
      const initial = initialOf(s.ko);
      const last = out[out.length - 1];
      if (last?.initial === initial) last.similes.push(s);
      else out.push({ initial, similes: [s] });
    }
    return out;
  }, [data, query]);

  // 경 화면의 비유 칩에서 왔으면 그 비유로 한 번 내려간다
  useEffect(() => {
    if (!selected || !groups.length) return;
    document
      .getElementById(`simile-${selected}`)
      ?.scrollIntoView({ block: "start" });
  }, [selected, groups.length]);

  if (data === null) return <Skeleton className="h-64 w-full rounded-2xl" />;
  if (data === "error")
    return (
      <p className="py-10 text-center text-sm text-faint">
        비유 자료를 불러오지 못했습니다.
      </p>
    );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="sr-only">비유 찾기</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="비유나 뜻으로 찾기 — 뗏목, 불, 갈애, raft …"
            className="h-10 rounded-xl border bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <nav aria-label="첫소리로 가기" className="flex flex-wrap gap-1.5">
          {groups.map((g) => (
            <a
              key={g.initial}
              href={`#initial-${g.initial}`}
              className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-primary hover:underline"
            >
              {g.initial}
            </a>
          ))}
        </nav>
      </div>

      {groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          찾는 비유가 없습니다.
        </p>
      ) : null}

      {groups.map((g) => (
        <section
          key={g.initial}
          id={`initial-${g.initial}`}
          className="flex scroll-mt-24 flex-col gap-3"
        >
          <h2 className="text-lg font-bold text-primary">{g.initial}</h2>
          {g.similes.map((simile) => (
            <article
              key={simile.id}
              id={`simile-${simile.id}`}
              className={cn(
                "scroll-mt-24 rounded-2xl border bg-card p-4 shadow-sm",
                simile.id === selected && "ring-2 ring-primary",
              )}
            >
              <h3 className="mb-2 font-bold">
                {simile.ko}{" "}
                <span lang="en" className="text-sm font-normal text-faint">
                  {simile.en}
                </span>
              </h3>
              <ul className="flex flex-col divide-y">
                {simile.items.map((item, n) => {
                  const shape = simileShape(simile, item);
                  const sutta = data.index.get(item.s);
                  return (
                    <li
                      key={`${item.ref}-${n}`}
                      className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-baseline sm:gap-3"
                    >
                      <span
                        className="min-w-0 flex-1 text-sm"
                        title={[item.ve, item.me].filter(Boolean).join(" — ")}
                      >
                        {shape ? <span>{shape}</span> : null}
                        {shape && item.m ? (
                          <span className="text-faint"> → </span>
                        ) : null}
                        {item.m ? (
                          <span className="font-semibold">{item.m}</span>
                        ) : null}
                      </span>
                      <Link
                        href={suttaHref(item.s, item.k)}
                        className="group flex shrink-0 items-baseline gap-2 text-sm"
                      >
                        <span className="text-xs text-faint">{item.ref}</span>
                        <span className="group-hover:text-primary group-hover:underline">
                          {titleOf(sutta, item.s) || suttaLabel(item.s)}
                        </span>
                        {sutta?.editions.some((e) => e.startsWith("kor")) ? (
                          <span className="rounded bg-brand-soft px-1 text-[10px] font-bold text-primary">
                            번역
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </article>
          ))}
        </section>
      ))}

      <p className="text-xs leading-relaxed text-faint">
        비유는 Access to Insight 의 비유 색인(Index of Similes)을 따른
        것입니다. 사람이 정리한 색인이며, ATI 에 영어 번역이 있는 경만
        다룹니다. 경 번호는 이 사이트 번호로 맞췄고(법구경은 그 게송으로
        바로 갑니다), 비유 이름과 뜻의 한국어는 이 사이트가 옮겼습니다. 줄에
        손을 올리면 ATI 의 영어 원문이 보입니다. 출처: © Access to Insight,
        Creative Commons Attribution 4.0 International License (CC BY 4.0).
      </p>
    </div>
  );
}
