/**
 * ATI 비유 — Access to Insight 의 Index of Similes(CC BY 4.0)를 사이트 자료 하나로.
 *
 *   content/ati-similes.json     비유 → [{ v(모습), m(뜻), ref(ATI 표기), s(경), k(법구경 게송 문장) }]   (scripts/extract-ati-similes.py)
 *   content/ati-simile-ko.json   영어 → 한국어 (이름·모습·뜻)
 *   → public/data/similes.json   { similes: [{ id, ko, en, items: [{ v, m, ve, me, ref, s, k? }] }] }
 *
 * 비유 색인 페이지(/similes/)와 경 화면의 비유 칩이 이 파일 하나를 함께 읽는다 (호스팅 파일 수 한도 때문에 한 파일).
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

const ROOT = process.cwd();
const raw = z
  .array(
    z.object({
      en: z.string(),
      items: z.array(
        z.object({
          v: z.string(),
          m: z.string(),
          ref: z.string(),
          s: z.string(),
          k: z.string().optional(),
          note: z.boolean().optional(),
        }),
      ),
    }),
  )
  .parse(
    JSON.parse(
      readFileSync(path.join(ROOT, "content/ati-similes.json"), "utf8"),
    ),
  );
const ko = z
  .object({
    names: z.record(z.string(), z.string()),
    vars: z.record(z.string(), z.string()),
    means: z.record(z.string(), z.string()),
  })
  .parse(
    JSON.parse(
      readFileSync(path.join(ROOT, "content/ati-simile-ko.json"), "utf8"),
    ),
  );

const used = new Set<string>();
const idOf = (en: string) => {
  const base =
    en
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .match(/[a-z]+/g)
      ?.slice(0, 3)
      .join("-") ?? "simile";
  let id = base;
  for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
  used.add(id);
  return id;
};

const missing: string[] = [];
const tr = (map: Record<string, string>, en: string) => {
  if (!en) return "";
  const v = map[en];
  if (v === undefined) missing.push(en);
  return v ?? en;
};
const similes = raw.map(({ en, items }) => ({
  id: idOf(en),
  ko: tr(ko.names, en),
  en,
  items: items.map((it) => ({
    v: it.note ? "끼사 고따미 이야기 (주석서)" : tr(ko.vars, it.v),
    m: tr(ko.means, it.m),
    ve: it.note ? "Kisa Gotami story (in the Commentaries)" : it.v,
    me: it.m,
    ref: it.ref,
    s: it.s,
    ...(it.k ? { k: it.k } : {}),
  })),
}));
if (missing.length) {
  console.error("한국어가 없는 말:", [...new Set(missing)]);
  process.exit(1);
}
writeFileSync(
  path.join(ROOT, "public/data/similes.json"),
  `${JSON.stringify({ similes })}\n`,
);
console.log(
  `ATI 비유 ${similes.length}개 · 참조 ${similes.reduce((n, s) => n + s.items.length, 0)}곳 · 경 ${new Set(similes.flatMap((s) => s.items.map((i) => i.s))).size}개`,
);
