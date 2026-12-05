import type { Similes } from "@/lib/content";

type Simile = Similes["similes"][number];
type Item = Simile["items"][number];

/** 받침이 있는 글자인가 */
function hasFinal(text: string): boolean {
  const c = text.codePointAt(text.length - 1) ?? 0;
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0;
}

/** 비유의 모습 — "의 짠맛"처럼 이름에 이어 붙는 말은 이름과 합친다 (바다의 짠맛) */
export function simileShape(simile: Simile, item: Item): string {
  const v = item.v;
  if (!v) return "";
  if (v.startsWith("과 ") && !hasFinal(simile.ko))
    return `${simile.ko}와${v.slice(1)}`;
  return /^(의|과|에) /.test(v) ? `${simile.ko}${v}` : v;
}

const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
/** 첫 글자의 첫소리 (된소리는 예사소리로) — 가나다 묶음용 */
export function initialOf(text: string): string {
  const c = text.codePointAt(0) ?? 0;
  if (c < 0xac00 || c > 0xd7a3) return "#";
  const ch = CHO[Math.floor((c - 0xac00) / 588)];
  return { ㄲ: "ㄱ", ㄸ: "ㄷ", ㅃ: "ㅂ", ㅆ: "ㅅ", ㅉ: "ㅈ" }[ch] ?? ch;
}
