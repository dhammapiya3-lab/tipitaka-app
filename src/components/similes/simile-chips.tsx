"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchSimiles, type Similes } from "@/lib/content";

/** 경 화면 위의 ATI 비유 (Access to Insight 비유 색인) — 누르면 비유 색인의 그 비유로 */
export function SimileChips({ suttaId }: { suttaId: string }) {
  const [similes, setSimiles] = useState<Similes | null>(null);
  useEffect(() => {
    let alive = true;
    fetchSimiles().then(
      (s) => alive && setSimiles(s),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, []);
  const mine =
    similes?.similes.filter((s) => s.items.some((i) => i.s === suttaId)) ??
    [];
  if (mine.length === 0) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1.5 print:hidden">
      <span className="text-xs font-semibold text-faint">비유</span>
      {mine.map((s) => {
        const meanings = [
          ...new Set(
            s.items.filter((i) => i.s === suttaId && i.m).map((i) => i.m),
          ),
        ];
        return (
          <Link
            key={s.id}
            href={`/similes/?s=${s.id}`}
            title={[s.en, ...meanings].join("\n")}
            className="rounded-full border border-primary/30 px-2.5 py-0.5 text-xs font-semibold text-primary hover:bg-brand-soft"
          >
            {s.ko}
          </Link>
        );
      })}
    </div>
  );
}
