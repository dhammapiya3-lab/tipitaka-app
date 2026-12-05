/**
 * 수따센따 옛 경 번호(alt_acronym) 다루기
 *
 * 우리 경 묶음이 수따센따와 다를 때(예: 우리 sn35.171-173 = 수따센따 sn35.171·172·173)
 * 수따센따에 적힌 첫 경의 옛 번호와 끝 경의 옛 번호를 합쳐 하나로 쓴다:
 *   "SN 35.168a" + "SN 35.168c" → "SN 35.168a–c"
 *   "AN 1.1.1"  + "AN 1.1.10"  → "AN 1.1.1–10"
 *   "AN 1.8.1"  + "AN 1.9.1"   → "AN 1.8.1–9.1"
 * 합친 표기는 수따센따에 그대로 있는 값이 아니므로 정보 화면에 그렇게 밝힌다.
 */

/** 범위로 적힌 옛 번호의 앞쪽 ("AN 2.3.3-4" → "AN 2.3.3") */
function startOf(alt: string): string {
  return alt.replace(/[-–][0-9a-z.]+$/, "");
}

/** 범위로 적힌 옛 번호의 끝쪽 ("AN 1.21.15-16" → "AN 1.21.16", "SN 35.137–138" → "SN 35.138") */
function endOf(alt: string): string {
  const m = alt.match(/^(.*?)([0-9a-z]+)[-–]([0-9a-z.]+)$/);
  if (!m) return alt;
  // 끝쪽에 점이 있으면("AN 1.8.1–9.1") 앞쪽의 같은 수만큼 마디를 바꾼다
  const head = m[1] + m[2];
  const tail = m[3];
  const dots = (tail.match(/\./g) ?? []).length;
  const parts = head.split(".");
  return [...parts.slice(0, parts.length - 1 - dots), tail].join(".");
}

/** 글자를 숫자 덩이·글자 덩이·나머지 한 글자씩으로 나눈다 */
function tokens(s: string): string[] {
  return s.match(/\d+|[a-z]+|[A-Z]+|./g) ?? [];
}

export function joinAltNumbers(first: string, last: string): string {
  const a = startOf(first);
  const b = endOf(last);
  if (a === b) return a;
  const ta = tokens(a);
  const tb = tokens(b);
  let i = 0;
  while (i < ta.length && i < tb.length && ta[i] === tb[i]) i++;
  // 같은 덩이로 끝나면(마침표 등) 다음 덩이부터 다르다고 본다. 숫자·글자 덩이 중간에서 자르지 않는다
  return `${a}–${tb.slice(i).join("")}`;
}
