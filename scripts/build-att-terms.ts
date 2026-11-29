/**
 * 주석서 풀이 찾기 — 주석서·복주석서 등이 풀이하는 낱말(VRI 원본에서 굵게 찍힌 표제어, 보통 "~ti" 앞)을 모아
 * 낱말로 찾을 수 있게 한다. 두 자료를 합친다 (2026-11-30 사용자 요청):
 *
 *  1. 이 사이트의 VRI 주석 원문(content/vri/*.json)의 굵은 표제어 — 결과에서 바로 그 주석 문단으로 간다.
 *  2. CST Bold Definitions (Digital Pāḷi Dictionary 프로젝트, Bodhirasa Bhikkhu 가 CST 전체에서 뽑은 것)
 *     content/bold-def/bold_definitions.tsv.gz — 율장·논장·청정도론 등 이 사이트에 아직 없는 책까지 들어 있다.
 *     · 이 사이트에 있는 주석 문단과 같은 글이면 그 문단으로 잇고, 1 과 같은 곳(같은 말·같은 문단)이면 한 번만 둔다.
 *     · 이 사이트에 없는 책이면 책·장 이름만 보여 준다(누를 곳 없음).
 *  3. 빠알리 용어집 통합 자료(github.com/dhammapiya3-lab/pali-glossary, glosses/)에서 「DPR」로만 표시된 줄
 *     (Digital Pāli Reader 의 attlist·tiklist 가운데 CST 굵은 글씨에 없는 것, CC BY-NC-SA 4.0) — content/bold-def/dpr-only.tsv
 *  4. 같은 통합 자료의 「자체 추출」 (2026-11-30 엄격 재검토판 6,053곳) — 문장 첫머리의
 *     「…nti / …ti」 꼴을 규칙으로 뽑고 AI 가 풀이가 맞다고 본 것 가운데 DPR·CST 굵은 글씨에 없는 것 (CC BY-NC-SA 4.0).
 *     content/bold-def/ti-own.tsv. 2 와 같은 규칙으로 잇거나 책 이름을 붙이고, 출처에 「자체 추출(AI 검토)」를 적는다.
 * 글은 바꾸지 않는다 — 1 은 그 줄, 2 는 그 자료의 문단을 그대로 보여 준다.
 *
 * 나오는 것: public/data/att/h<n>.json —
 *   { l: [글…], s: [출처 이름…], k: { 열쇠: [[표제어, 경 id(없으면 ""), 층, 문단(없으면 -1), l 번호, s 번호(없으면 -1)], …] } }
 *   층: 0 주석서 · 1 복주석서 (이 사이트 경) / 2 주석서 · 3 복주석서 · 4 본문 · 5 그 밖의 책 (이 사이트에 없는 책)
 *   문단 -1 + 경 id 있음 = 그 경 주석의 앞·끝 부분(머리말·맺음말)
 * 열쇠는 src/lib/att.ts 의 attKey 와 같아야 한다. 경 목록(public/data/sutta-index.json)을 읽으므로 build-content 다음에 돌린다.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { z } from "zod";
import { ATT_SHARDS, attKey, attShard } from "../src/lib/att";

const ROOT = process.cwd();
const VRI = path.join(ROOT, "content", "vri");
const BOLD_DEF = path.join(ROOT, "content", "bold-def", "bold_definitions.tsv.gz");
const TI_OWN = path.join(ROOT, "content", "bold-def", "ti-own.tsv");
const DPR_ONLY = path.join(ROOT, "content", "bold-def", "dpr-only.tsv");
const OUT = path.join(ROOT, "public", "data", "att");

const para = z.object({ para: z.number(), refs: z.array(z.string()).default([]), lines: z.array(z.string()) }).passthrough();
const commentary = z
  .object({
    vriCode: z.string().optional(),
    book: z.string(),
    paras: z.array(para),
    before: z.array(para).optional(),
    after: z.array(para).optional(),
  })
  .passthrough();
const vriFile = z
  .object({
    suttaId: z.string(),
    attha: commentary.nullable().optional(),
    tika: commentary.nullable().optional(),
    tika2: commentary.nullable().optional(),
  })
  .passthrough();
const indexSchema = z.array(
  z.object({ id: z.string(), commentary: z.array(z.string()).default([]) }).passthrough(),
);

const BOLD = /<b>(.*?)<\/b>/g;
/** 여러 낱말 표제어 속 낱말을 따로 찾게 해 줄 때, 이만큼보다 자주 나오는 낱말은 뺀다 */
const PART_LIMIT = 150;
/** 맞대어 볼 때만 쓰는 꼴: 태그·글자 아닌 것을 떼고 소문자 */
const flat = (s: string) => s.replace(/<[^>]+>/g, "").replace(/[^\p{L}\p{M}\p{N}]/gu, "").toLowerCase();

type Row = { term: string; sutta: string; layer: number; para: number; line: string; src: string };
type Place = { sutta: string; layer: 0 | 1; para: number; flat: string };

function main() {
  const indexFile = path.join(ROOT, "public", "data", "sutta-index.json");
  if (!existsSync(indexFile)) throw new Error("public/data/sutta-index.json 이 없습니다 — build:content 를 먼저 돌리세요");
  const index = indexSchema.parse(JSON.parse(readFileSync(indexFile, "utf8")));
  const order = new Map(index.map((e, i) => [e.id, i]));
  const shown = new Map(index.map((e) => [e.id, new Set(e.commentary)]));

  const files = readdirSync(VRI)
    .filter((f) => f.endsWith(".json") && !f.endsWith(".ko.json") && !f.startsWith("_"))
    .map((f) => vriFile.parse(JSON.parse(readFileSync(path.join(VRI, f), "utf8"))))
    .filter((d) => order.has(d.suttaId))
    .sort((a, b) => order.get(a.suttaId)! - order.get(b.suttaId)!);

  // ── 1. 이 사이트의 VRI 주석 ─────────────────────────────
  // 같은 주석 문단이 여러 경 파일에 들어 있다(묶음 경) — 문단의 refs 가 가리키는 경을 고르고, 없으면 처음 경
  const owner = new Map<string, { code: string; sutta: string; layer: 0 | 1; para: number; lines: string[] }>();
  const extras = new Map<string, Place[]>(); // vriCode → 앞·끝 부분 (문단 -1)
  for (const d of files) {
    for (const name of ["attha", "tika", "tika2"] as const) {
      const c = d[name];
      const layer = name === "attha" ? 0 : 1;
      if (!c || !shown.get(d.suttaId)?.has(layer === 0 ? "attha" : "tika")) continue;
      const code = c.vriCode ?? c.book;
      const ex = extras.get(code) ?? [];
      extras.set(code, ex);
      for (const p of [...(c.before ?? []), ...(c.after ?? [])]) {
        const f = flat(p.lines.join(""));
        if (!ex.some((t) => t.flat === f)) ex.push({ sutta: d.suttaId, layer, para: -1, flat: f });
      }
      for (const p of c.paras) {
        const at = `${code}/${p.para}`;
        const refSutta = p.refs.some((r) => r.split(":")[0] === d.suttaId);
        if (owner.has(at) && !refSutta) continue; // 이미 다른 경에서 본 문단
        owner.set(at, { code, sutta: d.suttaId, layer, para: p.para, lines: p.lines });
      }
    }
  }
  // vriCode → 문단 자리들 (CST 자료를 이을 때)
  const byCode = new Map<string, Place[]>();
  for (const [code, ex] of extras) byCode.set(code, [...ex]);
  const rows: Row[] = [];
  const own = new Set<string>(); // 열쇠/경/층/문단 — 2 와 겹치는지 볼 때
  for (const o of owner.values()) {
    byCode.get(o.code)!.push({ sutta: o.sutta, layer: o.layer, para: o.para, flat: flat(o.lines.join("")) });
    for (const line of o.lines) {
      const seen = new Set<string>();
      for (const m of line.matchAll(BOLD)) {
        const term = m[1].replace(/<[^>]+>/g, "").trim();
        if (!term || seen.has(term)) continue;
        seen.add(term);
        rows.push({ term, sutta: o.sutta, layer: o.layer, para: o.para, line, src: "" });
        own.add(`${attKey(term)}/${o.sutta}/${o.layer}/${o.para}`);
      }
    }
  }
  const fromSite = rows.length;

  // ── 2. CST Bold Definitions ─────────────────────────────
  let linked = 0;
  let dup = 0;
  let other = 0;
  if (existsSync(BOLD_DEF)) {
    const tsv = gunzipSync(readFileSync(BOLD_DEF)).toString("utf8").split(/\r?\n/);
    const head = tsv[0].split("\t");
    const col = (n: string) => {
      const i = head.indexOf(n);
      if (i < 0) throw new Error(`bold_definitions.tsv: '${n}' 칸이 없습니다`);
      return i;
    };
    const [cFile, cBook, cTitle, cSub, cBold, cText] = ["file_name", "book", "title", "subhead", "bold", "commentary"].map(col);
    for (let i = 1; i < tsv.length; i++) {
      if (!tsv[i]) continue;
      const f = tsv[i].split("\t");
      const term = (f[cBold] ?? "").trim();
      const text = (f[cText] ?? "").trim();
      if (!term || !text || attKey(term).length < 2) continue;
      const code = f[cFile].replace(/\.xml$/, "");
      const kind = code.split(".").pop();
      const want = flat(text).slice(0, 200);
      const hit = want ? byCode.get(code)?.find((t) => t.flat.includes(want)) : undefined;
      if (hit) {
        const id = `${attKey(term)}/${hit.sutta}/${hit.layer}/${hit.para}`;
        if (own.has(id)) {
          dup++;
          continue;
        }
        own.add(id);
        rows.push({ term, sutta: hit.sutta, layer: hit.layer, para: hit.para, line: text, src: "" });
        linked++;
        continue;
      }
      const layer = kind === "att" ? 2 : kind === "tik" ? 3 : kind === "mul" ? 4 : 5;
      const src = [f[cBook], f[cTitle], f[cSub]].map((s) => (s ?? "").trim()).filter(Boolean).join(" · ");
      rows.push({ term, sutta: "", layer, para: -1, line: text, src });
      other++;
    }
  } else console.warn(`${BOLD_DEF} 이 없어 CST Bold Definitions 는 넣지 않습니다`);

  // ── 3·4. 빠알리 용어집 통합 자료의 DPR 만 있는 줄 · 자체 추출 ─────
  const extra: Record<string, { linked: number; other: number; dup: number }> = {};
  for (const [file, mark] of [
    [DPR_ONLY, "DPR"],
    [TI_OWN, "자체 추출(AI 엄격 검토)"],
  ] as const) {
    const n = (extra[mark] = { linked: 0, other: 0, dup: 0 });
    if (!existsSync(file)) continue;
    const tsv = readFileSync(file, "utf8").split(/\r?\n/);
    const head = tsv[0].split("\t");
    const col = (name: string) => {
      const i = head.indexOf(name);
      if (i < 0) throw new Error(`${path.basename(file)}: '${name}' 칸이 없습니다`);
      return i;
    };
    const [cTerm, cText, cBook, cFile, cMm, cSec] = ["표제", "풀이 구절", "책", "파일", "미얀마 6차 결집판", "§"].map(col);
    for (let i = 1; i < tsv.length; i++) {
      if (!tsv[i]) continue;
      const f = tsv[i].split("\t");
      const term = (f[cTerm] ?? "").trim();
      const text = (f[cText] ?? "").trim();
      if (!term || !text || attKey(term).length < 2) continue;
      const code = (f[cFile] ?? "").replace(/\.xml$/, "");
      const want = flat(text).slice(0, 200);
      const hit = want ? byCode.get(code)?.find((t) => t.flat.includes(want)) : undefined;
      if (hit) {
        const id = `${attKey(term)}/${hit.sutta}/${hit.layer}/${hit.para}`;
        if (own.has(id)) {
          n.dup++;
          continue;
        }
        own.add(id);
        rows.push({ term, sutta: hit.sutta, layer: hit.layer, para: hit.para, line: text, src: mark });
        n.linked++;
        continue;
      }
      const kind = code.split(".").pop();
      const layer = kind === "att" ? 2 : kind === "tik" ? 3 : kind === "mul" ? 4 : 5;
      const where = [f[cBook], f[cSec] ? `§${f[cSec]}` : "", f[cMm] ? `미얀마판 ${f[cMm]}` : ""]
        .map((x) => (x ?? "").trim())
        .filter(Boolean);
      rows.push({ term, sutta: "", layer, para: -1, line: text, src: `${where.join(" · ")} · ${mark}` });
      n.other++;
    }
  }

  // ── 열쇠마다 모으기 ─────────────────────────────────────
  // 여러 낱말 표제어("paṭipanno hotī")는 통째 열쇠와 낱말마다의 열쇠 — 아주 흔한 낱말(na·ca·hoti 등)은 낱말 열쇠에서 뺀다
  const partCount = new Map<string, number>();
  for (const r of rows) {
    const parts = r.term.split(/\s+/);
    if (parts.length > 1) for (const k of new Set(parts.map(attKey))) partCount.set(k, (partCount.get(k) ?? 0) + 1);
  }
  type Out = [string, string, number, number, number, number];
  const shards = Array.from({ length: ATT_SHARDS }, () => ({
    l: [] as string[],
    lAt: new Map<string, number>(),
    s: [] as string[],
    sAt: new Map<string, number>(),
    k: {} as Record<string, Out[]>,
  }));
  const terms = new Set<string>();
  for (const r of rows) {
    const parts = r.term.split(/\s+/).map(attKey);
    const keys = new Set(
      [attKey(r.term), ...(parts.length > 1 ? parts.filter((k) => (partCount.get(k) ?? 0) <= PART_LIMIT) : [])].filter(
        (k) => k.length > 1,
      ),
    );
    for (const k of keys) {
      const s = shards[attShard(k)];
      let li = s.lAt.get(r.line);
      if (li === undefined) s.lAt.set(r.line, (li = s.l.push(r.line) - 1));
      let si = -1;
      if (r.src) {
        const got = s.sAt.get(r.src);
        si = got ?? s.s.push(r.src) - 1;
        if (got === undefined) s.sAt.set(r.src, si);
      }
      (s.k[k] ??= []).push([r.term, r.sutta, r.layer, r.para, li, si]);
    }
    terms.add(r.term.toLowerCase());
  }
  // 차례: 이 사이트 경(경 차례 → 주석서 먼저 → 문단) → 그 밖의 책(자료 차례 그대로)
  for (const s of shards)
    for (const list of Object.values(s.k))
      list.sort((a, b) => {
        const sa = a[1] ? 0 : 1;
        const sb = b[1] ? 0 : 1;
        if (sa !== sb || sa === 1) return sa - sb;
        return order.get(a[1])! - order.get(b[1])! || a[2] - b[2] || a[3] - b[3];
      });

  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  shards.forEach((s, i) => writeFileSync(path.join(OUT, `h${i}.json`), JSON.stringify({ l: s.l, s: s.s, k: s.k })));
  writeFileSync(path.join(OUT, "info.json"), JSON.stringify({ shards: ATT_SHARDS, entries: rows.length, terms: terms.size }));
  console.log(
    `주석서 풀이: 이 사이트 주석 ${fromSite.toLocaleString()}곳 + CST Bold Definitions ${(linked + other).toLocaleString()}곳` +
      ` (이 사이트 문단에 이음 ${linked.toLocaleString()}, 그 밖의 책 ${other.toLocaleString()}, 겹쳐서 뺌 ${dup.toLocaleString()})` +
      Object.entries(extra)
        .map(([m, n]) => ` + ${m} ${(n.linked + n.other).toLocaleString()}곳 (이음 ${n.linked}, 그 밖 ${n.other}, 겹쳐서 뺌 ${n.dup})`)
        .join("") +
      ` · 서로 다른 말 ${terms.size.toLocaleString()}개 · 조각 ${ATT_SHARDS}개`,
  );
}

main();
