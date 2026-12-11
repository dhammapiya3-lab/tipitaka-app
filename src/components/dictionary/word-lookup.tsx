"use client";

import { Check, CloudOff, Pencil, SearchX } from "lucide-react";
import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import { PronounceButtons } from "@/components/dictionary/pronounce-button";
import { EmptyState } from "@/components/shared/empty-state";
import { InlineText } from "@/components/sutta/inline-text";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  analyzeParts,
  fetchDpdFamily,
  fetchDpdFreqLayout,
  fetchDpdFrequency,
  fetchDpdTemplates,
  fetchInflections,
  lookupWord,
  type AttHit,
  type PartAnalysis,
  type SplitWays,
  type WordLookup,
} from "@/lib/content";
import { suttaHref, suttaLabel } from "@/lib/format";
import { DPD_AUDIO_ENABLED } from "@/lib/dpd-audio";
import { normalizeWord } from "@/lib/pali";
import {
  DICTIONARY_LABELS,
  DICTIONARY_ORDER,
  LICENSE_UNKNOWN,
} from "@/lib/constants";
import { parseInline } from "@/lib/segments";
import { cn } from "@/lib/utils";
import { useRecentStore } from "@/store/recent";
import { useSettingsStore } from "@/store/settings";
import type {
  DictionaryId,
  DpdEntry,
  DpdFamily,
  DpdFamilyKind,
  DpdFreqRow,
  DpdFrequency,
  DpdTemplate,
  PlainDictionaryId,
  PlainEntry,
} from "@/types";

/** 뜻풀이 글만 있는 사전들 — 표시 순서, 글 언어, 출처 */
const PLAIN_SECTIONS: {
  id: PlainDictionaryId;
  lang: string;
  credit: string | null;
  /** 출처 줄에 이용 조건이 이미 들어 있거나 허락을 받은 사전 */
  licensed?: boolean;
}[] = [
  {
    id: "kpts",
    licensed: true,
    lang: "ko",
    credit:
      "K-PTSdic. 한글빠알리사전 · 원문 표기: 선운사대학원용 초역, 박경숙 · 편집: 빅쿠 재연, 환성, 성륜, 성각, 진일, 법이, 원경, 대산, 보적, 무진, 원우 · 사용 허락: 자비선사 초기불교승가대학원(법인 스님)의 법보시 공유 허락을 받음",
  },
  {
    id: "pts",
    licensed: true,
    lang: "en",
    credit:
      'Pāḷi Text Society’s Pāḷi-English Dictionary (PTS PED) — T. W. Rhys Davids · W. Stede 지음, Ānandajoti Bhikkhu 개정판(2025, ancient-buddhist-texts.net). © Pali Text Society, CC BY-NC 3.0. 개정판에 없는 표제어 116개는 예전 Buddhadust 디지털판 뜻풀이("예전 판" 표시)입니다.',
  },
  {
    id: "cone",
    licensed: true,
    lang: "en",
    credit:
      "A Dictionary of Pāli I–III (a–bh) — Margaret Cone 지음. © Pali Text Society. Pali Text Society가 gandhari.org/dop에서 무료로 공개한 자료입니다. Digital Pāḷi Dictionary 사이트에서 공개된 자료를 가져왔습니다.",
  },
  {
    id: "peu",
    lang: "en",
    credit:
      "Pali English Abhidhan (PEA, 예전 이름 Pali English Ultimate) — 27권이 넘는 『Pāḷi Myanmar Abhidhān』을 영어로 옮기며 크게 줄인 사전으로, Tipitaka Pali Reader(TPR)를 위해 만들어졌습니다. 번역 작업: pm12e 프로젝트(pm12e.pali.tools). 약 80%는 사람이, 나머지는 기계가 번역해서 어색한 문장이 섞여 있습니다. 이용 조건: 오픈 소스이며, 출처를 밝히면 자유롭게 쓸 수 있습니다(Bhante Subhuti 스님 답장). Digital Pāḷi Dictionary 사이트에서 공개된 자료를 가져왔습니다.",
  },
  {
    id: "mm",
    lang: "my",
    credit:
      "Tipiṭaka Pāḷi-Myanmar Abhidhān — 1950년대부터 2023년까지 미얀마 학승들이 편찬한 삼장 빠알리-미얀마어 사전(25권). Pn Daza 스님이 만드신 Tipiṭaka App과 Tipiṭaka Abidan의 자료를 가져와 다듬었습니다.",
  },
  {
    id: "sibd",
    licensed: true,
    lang: "si",
    credit:
      "빠알리-싱할라 사전 (Buddhadatta) — Path Nirvana Foundation이 정리해 GitHub(pnfo/pali-sinhala-dictionary)에 공개한 자료입니다. Path Nirvana Foundation의 사용 허락을 받았습니다(2026-11). 뜻풀이 첫 줄은 싱할라 글자 원래 표제어입니다.",
  },
  {
    id: "sisu",
    licensed: true,
    lang: "si",
    credit:
      "빠알리-싱할라 사전 (Sumaṅgala) — Path Nirvana Foundation이 정리해 GitHub(pnfo/pali-sinhala-dictionary)에 공개한 자료입니다. Path Nirvana Foundation의 사용 허락을 받았습니다(2026-11). 뜻풀이 첫 줄은 싱할라 글자 원래 표제어와 원서 쪽입니다.",
  },
  {
    id: "dppn",
    licensed: true,
    lang: "en",
    credit:
      "Dictionary of Pāli Proper Names — G. P. Malalasekera 지음, Ānandajoti Bhikkhu 개정(2025). ancient-buddhist-texts.net 에서 공개한 자료입니다. CC BY-SA 4.0. 개정판은 원서를 그대로 옮긴 것이 아니므로 인용할 때는 인쇄본을 확인하라고 개정자가 밝히고 있습니다.",
  },
];

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; result: WordLookup };

/** 사전 선택 칩 — 경 읽기의 단어 창과 사전 화면이 같이 쓴다. */
export function DictionaryPicker() {
  const dictionaries = useSettingsStore((s) => s.dictionaries);
  const toggle = useSettingsStore((s) => s.toggleDictionary);
  const wordLinks = useSettingsStore((s) => s.dictWordLinks);
  const setWordLinks = useSettingsStore((s) => s.setDictWordLinks);
  const hidden = useSettingsStore((s) => s.hiddenDictionaries);
  const setHidden = useSettingsStore((s) => s.setDictionaryHidden);
  const [editing, setEditing] = useState(false);
  const visible = DICTIONARY_ORDER.filter((id) => !hidden.includes(id));
  return (
    <div className="flex flex-col gap-2">
      <div
        className="flex flex-wrap items-center gap-1.5"
        role="group"
        aria-label="사전 선택"
      >
        {visible.map((id) => {
          const on = dictionaries.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(id)}
              className={cn(
                "h-8 rounded-lg border px-2.5 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                on
                  ? "border-transparent bg-brand-soft font-semibold text-brand-ink"
                  : "border-line-strong bg-card font-medium text-muted-foreground hover:bg-hover",
              )}
            >
              {DICTIONARY_LABELS[id]}
            </button>
          );
        })}
        {/* 칩 줄에 보일 사전 고르기 */}
        <button
          type="button"
          aria-expanded={editing}
          onClick={() => setEditing((v) => !v)}
          title="칩 줄에 보일 사전 고르기"
          className={cn(
            "inline-flex h-8 items-center gap-1 rounded-lg border border-dashed px-2 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
            editing
              ? "border-primary text-primary"
              : "border-line-strong text-muted-foreground hover:bg-hover",
          )}
        >
          <Pencil className="size-3.5" aria-hidden />
          편집
        </button>
        {/* 영어 풀이(PTS·Cone·PEU) 속 빠알리 낱말을 눌러 다시 찾기 — 기본 켬 */}
        <button
          type="button"
          role="switch"
          aria-checked={wordLinks}
          onClick={() => setWordLinks(!wordLinks)}
          title="사전 풀이 속 빠알리 낱말(점선 밑줄)을 누르면 그 낱말을 다시 찾습니다"
          className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-muted-foreground hover:bg-hover"
        >
          <span
            aria-hidden
            className={cn(
              "relative h-4 w-7 rounded-full transition-colors",
              wordLinks ? "bg-primary" : "bg-gray-300 dark:bg-muted",
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 size-3 rounded-full bg-white transition-all",
                wordLinks ? "left-3.5" : "left-0.5",
              )}
            />
          </span>
          풀이 속 낱말 링크
        </button>
      </div>
      {/* 사전 고르기 — 창(Dialog)으로 띄워 좁은 풀이 창 안에서도 잘리지 않게 */}
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>사전 고르기</DialogTitle>
            <DialogDescription>
              체크한 사전만 칩 줄에 보입니다. 숨긴 사전은 찾기에서도 빠지고,
              여기서 언제든 다시 꺼낼 수 있습니다.
            </DialogDescription>
          </DialogHeader>
          <ul className="flex flex-col gap-0.5">
            {DICTIONARY_ORDER.map((id) => {
              const show = !hidden.includes(id);
              const last = show && visible.length === 1;
              return (
                <li key={id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={show}
                    disabled={last}
                    onClick={() => setHidden(id, show)}
                    title={last ? "사전 하나는 남겨 두어야 합니다" : undefined}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-hover disabled:opacity-60"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "flex size-4 shrink-0 items-center justify-center rounded border",
                        show
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-line-strong bg-card",
                      )}
                    >
                      {show ? <Check className="size-3" /> : null}
                    </span>
                    <span
                      className={
                        show ? "text-foreground" : "text-muted-foreground"
                      }
                    >
                      {DICTIONARY_LABELS[id]}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/**
 * 단어 하나의 사전 결과.
 * onSearch 가 있으면 자판 글자로 찾았을 때 다른 형태를 눌러 다시 찾을 수 있다.
 */
export function WordLookupResult({
  word,
  onSearch,
  columns = false,
}: {
  word: string;
  onSearch?: (word: string) => void;
  /** 넓은 칸(컴퓨터 아래 칸): 사전들을 옆으로 나란히 */
  columns?: boolean;
}) {
  const dictWordLinks = useSettingsStore((s) => s.dictWordLinks);
  const dictionaries = useSettingsStore((s) => s.dictionaries);
  const dictKey = DICTIONARY_ORDER.filter((d) => dictionaries.includes(d)).join(
    ",",
  );
  const [state, setState] = useState<State & { key: string }>({
    status: "loading",
    key: "",
  });
  const [attempt, setAttempt] = useState(0);
  const key = `${word}|${dictKey}|${attempt}`;

  useEffect(() => {
    let cancelled = false;
    const dicts = DICTIONARY_ORDER.filter((d) =>
      dictKey.split(",").includes(d),
    );
    lookupWord(word, dicts)
      .then((result) => {
        if (cancelled) return;
        setState({ status: "ready", result, key });
        // 사전 화면의 "최근 찾은 단어"에 남긴다 (실제로 찾은 형태로)
        useRecentStore.getState().add(result.normalized || word);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setState({
            status: "error",
            message: e instanceof Error ? e.message : "사전을 받지 못했습니다",
            key,
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [word, dictKey, key]);

  if (state.key !== key || state.status === "loading") {
    return (
      <div className="flex flex-col gap-3" aria-busy>
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }
  if (state.status === "error") {
    return (
      <EmptyState
        icon={CloudOff}
        title="사전 검색에 실패했습니다"
        description={state.message}
        action={
          <Button onClick={() => setAttempt((n) => n + 1)}>다시 시도</Button>
        }
      />
    );
  }

  const { result } = state;
  const count = (id: DictionaryId) =>
    (id === "dpd" ? result.dpd : result[id]).length;
  const resolved = (
    <>
      <ResolvedNote word={word} result={result} onSearch={onSearch} />
      {result.split.ways.length ? (
        <AnalysisCard
          key={result.normalized || word}
          word={result.normalized || word}
          split={result.split}
          onSearch={onSearch}
        />
      ) : null}
    </>
  );
  if (dictionaries.every((id) => count(id) === 0)) {
    if (result.split.ways.length) return resolved;
    return (
      <>
        {resolved}
        <EmptyState
          icon={SearchX}
          title={`“${word}”의 사전 검색 결과가 없습니다`}
          description="다른 사전을 켜거나 기본형으로 찾아 보세요."
        />
      </>
    );
  }

  return (
    <div
      className={
        columns
          ? "grid items-start gap-4 xl:grid-cols-2 [&>*:first-child:not(section)]:col-span-full"
          : "flex flex-col gap-6"
      }
    >
      {resolved}
      {/* 사전은 고른 차례대로 (먼저 켠 사전이 앞) */}
      {dictionaries.map((id) =>
        id === "dpd" ? (
          result.dpd.length > 0 ? (
            <section
              key="dpd"
              className="rounded-2xl border bg-card px-5 pt-4 pb-3 shadow-sm"
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <h3 className="font-pali text-base font-bold">
                  {DICTIONARY_LABELS.dpd}
                </h3>
                <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-semibold text-muted-foreground">
                  English
                </span>
              </div>
              <div className="flex flex-col divide-y">
                {result.dpd.map((entry) => (
                  <DpdCard key={entry.id} entry={entry} onSearch={onSearch} />
                ))}
              </div>
              <p className="t-meta mt-2">
                Digital Pāḷi Dictionary (DPD) — 보디라사(Bodhirasa) 스님과
                기여자들이 만드는 빠알리-영어 사전입니다. 사전 자료, 문법 모듈,
                화면 양식을 DPD에서 가져왔습니다. 매달 고쳐지는 진행 중인
                작업입니다. (사용한 판: v0.4.20261026, 이용 조건 CC BY-NC-SA
                4.0)
                {DPD_AUDIO_ENABLED
                  ? " 발음 음성(남·여)은 DPD가 Bhashini(인도 정부 AI 음성)로 만든 기계 음성입니다."
                  : null}
              </p>
            </section>
          ) : null
        ) : id === "att" ? (
          result.att.length > 0 ? (
            <AttSection key="att" hits={result.att} />
          ) : null
        ) : (
          (() => {
            const sec = PLAIN_SECTIONS.find((x) => x.id === id);
            if (!sec || result[id].length === 0) return null;
            return (
              <section key={id} className="flex flex-col gap-3">
                <SectionTitle id={id} />
                {result[id].map((entry) => (
                  <PlainCard
                    key={entry.headword}
                    entry={entry}
                    lang={sec.lang}
                    onSearch={
                      sec.lang === "en" && dictWordLinks ? onSearch : undefined
                    }
                  />
                ))}
                <p className="t-meta">
                  {sec.credit ?? ""}
                  {sec.licensed
                    ? ""
                    : `${sec.credit ? " · " : ""}이용 조건 ${LICENSE_UNKNOWN}`}
                </p>
              </section>
            );
          })()
        ),
      )}
    </div>
  );
}

/** 빠알리 자판 없이 쳐서 다른 형태로 찾았을 때 알리고, 다른 후보를 고르게 한다 */
function ResolvedNote({
  word,
  result,
  onSearch,
}: {
  word: string;
  result: WordLookup;
  onSearch?: (word: string) => void;
}) {
  if (
    result.normalized === normalizeWord(word) &&
    result.alternatives.length === 0
  )
    return null;
  return (
    <div className="t-sub flex flex-wrap items-center gap-1.5 rounded-lg bg-surface-2 px-3 py-2">
      <span>
        “{word}” →{" "}
        <strong lang="pi" className="font-bold text-foreground">
          {result.normalized}
        </strong>{" "}
        로 찾았습니다.
      </span>
      {result.alternatives.length > 0 && onSearch ? (
        <>
          <span>다른 형태:</span>
          {result.alternatives.slice(0, 8).map((alt) => (
            <button
              key={alt}
              type="button"
              lang="pi"
              onClick={() => onSearch(alt)}
              className="rounded-md border border-line-strong bg-card px-1.5 text-sm font-medium hover:bg-hover"
            >
              {alt}
            </button>
          ))}
        </>
      ) : null}
    </div>
  );
}

/** 주석서 풀이 — 주석서·복주석서에서 이 말을 굵은 표제어로 풀이한 줄들 (원문 그대로) */
const ATT_PAGE = 20;
function AttSection({ hits }: { hits: AttHit[] }) {
  type Filter = "all" | "attha" | "tika" | "more";
  const [filter, setFilter] = useState<Filter>("all");
  const [shown, setShown] = useState(ATT_PAGE);
  const inFilter = (h: AttHit, f: Filter) =>
    f === "all" ||
    (f === "more" ? h.layer === "mula" || h.layer === "other" : h.layer === f);
  const list = hits.filter((h) => inFilter(h, filter));
  const chip = (id: Filter, label: string) => {
    const n = hits.filter((h) => inFilter(h, id)).length;
    if (id !== "all" && n === 0) return null;
    return (
      <button
        key={id}
        type="button"
        aria-pressed={filter === id}
        onClick={() => {
          setFilter(id);
          setShown(ATT_PAGE);
        }}
        className={cn(
          "h-7 rounded-lg border px-2 text-xs transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          filter === id
            ? "border-transparent bg-brand-soft font-semibold text-brand-ink"
            : "border-line-strong bg-card font-medium text-muted-foreground hover:bg-hover",
        )}
      >
        {label} {n.toLocaleString()}
      </button>
    );
  };
  const layerName = (h: AttHit) =>
    h.layer === "attha"
      ? "주석서"
      : h.layer === "tika"
        ? "복주석서"
        : h.layer === "mula"
          ? "본문"
          : "";
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle id="att" />
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="주석 층">
        {chip("all", "모두")}
        {chip("attha", "주석서")}
        {chip("tika", "복주석서")}
        {chip("more", "본문·그 밖")}
      </div>
      <ul className="flex flex-col divide-y rounded-2xl border bg-card px-4 shadow-sm">
        {list.slice(0, shown).map((h) => (
          <li
            key={`${h.suttaId}/${h.layer}/${h.para}/${h.source}/${h.term}/${h.line}`}
            className="py-2.5"
          >
            <p lang="pi" className="font-pali leading-relaxed">
              <Rich text={h.line} />
            </p>
            {h.suttaId ? (
              <Link
                href={suttaHref(
                  h.suttaId,
                  h.para !== null ? `${h.layer}-p${h.para}` : undefined,
                  h.layer === "tika" ? "tika" : "attha",
                )}
                className="t-meta mt-1 inline-block hover:text-primary hover:underline"
              >
                {suttaLabel(h.suttaId)} {layerName(h)}
                {h.para === null ? " (앞·끝 부분)" : ""}에서 보기
                {h.source ? ` · ${h.source}` : ""}
              </Link>
            ) : (
              <p lang="pi" className="t-meta mt-1 font-pali">
                {layerName(h) ? `${layerName(h)} · ` : ""}
                {h.source}
              </p>
            )}
          </li>
        ))}
      </ul>
      {list.length > shown ? (
        <Button variant="outline" onClick={() => setShown((n) => n + ATT_PAGE)}>
          더 보기 ({(list.length - shown).toLocaleString()}곳 남음)
        </Button>
      ) : null}
      <p className="t-meta">
        VRI 제6차 결집본에서 굵게 찍힌 표제어(풀이하는 말, 보통 “~ti” 앞)를
        모았습니다. 이 사이트에 있는 경의 주석서·복주석서는 그 문단으로 갈 수
        있고, 율장·논장·청정도론 등 아직 이 사이트에 없는 책은 CST Bold
        Definitions(Digital Pāḷi Dictionary, Bodhirasa Bhikkhu)·DPR(Digital Pāli
        Reader 용어 목록)에서 가져와 책·장 이름을 붙였습니다. 「자체 추출(AI
        엄격 검토)」 표시는 빠알리 용어집 (dhammapiya3-lab/pali-glossary)이 두
        자료에 없는 풀이를 뽑아 AI가 엄격한 기준으로 고른 것이라, 인용 전에
        원문을 확인하세요. 겹치는 곳은 한 번만 보여 줍니다. 글은 원문
        그대로입니다.
      </p>
    </section>
  );
}

function SectionTitle({ id }: { id: DictionaryId }) {
  return <h3 className="t-card">{DICTIONARY_LABELS[id]}</h3>;
}

/** 글자 속 <b>·<i> 를 안전하게 그린다 */
function Rich({ text }: { text: string }) {
  return <InlineText parts={parseInline(text)} />;
}

type DpdTab =
  "grammar" | "examples" | "declension" | DpdFamilyKind | "frequency";

/** DPD 의견 보내기 (DPD 가 쓰는 구글 설문 — 낱말 번호·표제어를 미리 채운다) */
function dpdFeedbackUrl(entry: DpdEntry): string {
  return (
    "https://docs.google.com/forms/d/e/1FAIpQLSf9boBe7k5tCwq7LdWgBHHGIPVc4ROO5yjVDo1X5LDAxkmGWQ/viewform?usp=pp_url" +
    `&entry.438735500=${encodeURIComponent(`${entry.id} ${entry.lemma}`)}`
  );
}

const FAMILY_LABEL: Record<DpdFamilyKind, string> = {
  root: "root family",
  word: "word family",
  compound: "compound family",
  idiom: "idioms",
  set: "sets",
};

/** 원래 앱과 같은 DPD 표제어 — 호박색 표제어, 품사 + 굵은 뜻; lit. [구성] ✓, 아래에 동그란 단추들 */
function DpdCard({
  entry,
  onSearch,
}: {
  entry: DpdEntry;
  onSearch?: (word: string) => void;
}) {
  const [tab, setTab] = useState<DpdTab | null>(null);
  const rows: [string, string][] = [
    ["Grammar", entry.grammar],
    ["Root", entry.root],
    ["Base", entry.base],
    ["Construction", entry.construction],
    ["Derivative", entry.derivative],
    ["Compound", entry.compound],
    ["Antonym", entry.antonym],
    ["Synonym", entry.synonym],
    ["Variant", entry.variant],
    ["Commentary", entry.commentary],
    ["Notes", entry.notes],
    ["Sanskrit", entry.sanskrit],
  ];
  const meaning = entry.meaning1 || entry.meaning2;
  const verb = /^(pr|aor|fut|opt|imp|cond|perf)$/.test(entry.pos);
  const pill = (id: DpdTab, label: string) => (
    <button
      key={id}
      type="button"
      aria-expanded={tab === id}
      onClick={() => setTab((t) => (t === id ? null : id))}
      className={cn(
        "rounded-full border px-3 py-1 font-pali text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        tab === id
          ? "border-primary bg-brand-soft text-primary"
          : "border-gray-300 text-gray-600 hover:border-amber-300 hover:bg-amber-50 dark:border-border dark:text-muted-foreground",
      )}
    >
      {label}
    </button>
  );
  const fam = entry.fam ?? {};
  const familyKeys = (kind: DpdFamilyKind): string[] => {
    const v = fam[kind];
    return v === undefined ? [] : Array.isArray(v) ? v : [v];
  };

  return (
    <article className="flex flex-col gap-2 py-3 first:pt-1">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h4
          lang="pi"
          className="font-pali text-lg font-bold text-amber-800 dark:text-amber-300"
        >
          {entry.lemma}
        </h4>
        {DPD_AUDIO_ENABLED ? <PronounceButtons lemma={entry.lemma} /> : null}
      </div>
      <p className="font-pali leading-relaxed">
        <span>{entry.pos}.</span>{" "}
        {entry.meaning1 ? (
          <strong className="font-bold">
            <Rich text={meaning} />
          </strong>
        ) : (
          <Rich text={meaning} />
        )}
        {entry.meaningLit && !entry.meaning2.includes("; lit.") ? (
          <span>; lit. {entry.meaningLit}</span>
        ) : null}
        {entry.constructionSummary ? (
          <span lang="pi"> [{entry.constructionSummary}]</span>
        ) : null}
        {entry.meaning1 ? (
          <span className="ml-1 text-faint" title="DPD 에서 확인된 뜻">
            ✓
          </span>
        ) : null}
      </p>

      <div className="flex flex-wrap gap-2">
        {pill("grammar", "grammar")}
        {entry.examples.length > 0
          ? pill(
              "examples",
              entry.examples.length === 1 ? "example" : "examples",
            )
          : null}
        {entry.hasInflections
          ? pill("declension", verb ? "conjugation" : "declension")
          : null}
        {(["root", "word", "compound", "idiom", "set"] as const).map((kind) =>
          familyKeys(kind).length ? pill(kind, FAMILY_LABEL[kind]) : null,
        )}
        {pill("frequency", "frequency")}
        <a
          href={dpdFeedbackUrl(entry)}
          target="_blank"
          rel="noopener noreferrer"
          title="DPD 편집자에게 이 낱말에 대한 의견을 보냅니다 (구글 설문, 영어)"
          className="rounded-full border border-gray-300 px-3 py-1 font-pali text-sm font-semibold text-gray-600 transition-colors hover:border-amber-300 hover:bg-amber-50 dark:border-border dark:text-muted-foreground"
        >
          feedback ↗
        </a>
      </div>

      {tab === "grammar" ? (
        <table className="mt-1 w-full rounded-xl bg-gray-50 text-sm dark:bg-muted">
          <tbody>
            {rows
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <tr
                  key={label}
                  className="border-t border-gray-200 align-top first:border-t-0 dark:border-border"
                >
                  <th className="w-28 px-3 py-1.5 text-left font-semibold whitespace-nowrap text-muted-foreground">
                    {label}
                  </th>
                  <td
                    lang={label === "Grammar" ? undefined : "pi"}
                    className="py-1.5 pr-3 font-pali whitespace-pre-line"
                  >
                    <Rich text={value} />
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      ) : null}
      {tab === "examples" ? (
        <div className="mt-1 flex flex-col gap-3 rounded-xl bg-gray-50 p-3 dark:bg-muted">
          {entry.examples.map((ex, i) => (
            <blockquote key={i}>
              <p lang="pi" className="font-pali whitespace-pre-line">
                <Rich text={ex.text} />
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{ex.source}</p>
            </blockquote>
          ))}
        </div>
      ) : null}
      {tab === "declension" ? (
        <div className="mt-1 rounded-xl bg-gray-50 p-3 dark:bg-muted">
          <Inflections entry={entry} verb={verb} />
        </div>
      ) : null}
      {tab === "root" ||
      tab === "word" ||
      tab === "compound" ||
      tab === "idiom" ||
      tab === "set" ? (
        <div className="mt-1 flex flex-col gap-4 rounded-xl bg-gray-50 p-3 dark:bg-muted">
          {familyKeys(tab).map((key) => (
            <FamilyList
              key={`${tab}-${key}`}
              kind={tab}
              familyKey={key}
              self={entry.id}
              onSearch={onSearch}
            />
          ))}
        </div>
      ) : null}
      {tab === "frequency" ? (
        <div className="mt-1 rounded-xl bg-gray-50 p-3 dark:bg-muted">
          <FrequencyTable id={entry.id} />
        </div>
      ) : null}
    </article>
  );
}

function Inflections({ entry, verb }: { entry: DpdEntry; verb: boolean }) {
  const [templates, setTemplates] = useState<
    Record<string, DpdTemplate> | "error" | null
  >(null);
  useEffect(() => {
    if (!entry.pattern) return;
    let cancelled = false;
    fetchDpdTemplates().then(
      (t) => !cancelled && setTemplates(t),
      () => !cancelled && setTemplates("error"),
    );
    return () => {
      cancelled = true;
    };
  }, [entry.pattern]);
  const template =
    entry.pattern && templates && templates !== "error"
      ? templates[entry.pattern]
      : undefined;
  if (!entry.pattern || templates === "error" || (templates && !template))
    return <InflectionList id={entry.id} />;
  if (!template) return <Skeleton className="h-24 w-full" />;
  return <InflectionTable entry={entry} template={template} verb={verb} />;
}

/** DPD 와 같은 어형 변화표 — 어간 + 어미(굵게). 이 낱말 자신은 강조 */
function InflectionTable({
  entry,
  template,
  verb,
}: {
  entry: DpdEntry;
  template: DpdTemplate;
  verb: boolean;
}) {
  const stem = entry.stem ?? "";
  const lemma = entry.lemma.replace(/\s+\d.*$/, "");
  const num = entry.lemma.match(/\s+(\d.*)$/)?.[1];
  const [head, ...body] = template.rows;
  const cols = head.flatMap((_, i) => (i % 2 === 1 ? [i] : []));
  return (
    <div className="flex flex-col gap-3">
      <p lang="pi" className="font-pali text-[15px]">
        <b>{lemma}</b>
        {num ? <sup>{num}</sup> : null} is <b>{entry.pattern}</b>{" "}
        {verb ? "conjugation" : "declension"}
        {template.like && template.like !== "irreg" ? (
          <>
            {" "}
            (like <b>{template.like}</b>)
          </>
        ) : template.like === "irreg" ? (
          " (irregular)"
        ) : null}
      </p>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table
          lang="pi"
          className="w-full border-collapse text-center font-pali text-sm"
        >
          <thead>
            <tr className="bg-amber-50/70 dark:bg-muted">
              <th className="border-b px-3 py-2" />
              {cols.map((c) => (
                <th
                  key={c}
                  className="border-b border-l px-3 py-2 font-sans text-xs font-bold whitespace-nowrap"
                >
                  {head[c].join(", ")}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {body.map((row, r) => (
              <tr key={r} className="even:bg-gray-50/60 dark:even:bg-muted/40">
                <th className="border-t px-3 py-2 font-sans text-xs font-bold whitespace-nowrap">
                  {row[0]?.join(", ")}
                </th>
                {cols.map((c) => (
                  <td
                    key={c}
                    title={row[c + 1]?.join(", ")}
                    className="border-t border-l px-3 py-1.5 align-middle"
                  >
                    {(row[c] ?? []).map((ending, k) => {
                      const word = `${stem}${ending}`;
                      const self = word === lemma;
                      return (
                        <span
                          key={k}
                          className={cn(
                            "block whitespace-nowrap",
                            self &&
                              "mx-auto w-fit rounded-md bg-amber-100 px-1.5 text-amber-900 ring-1 ring-amber-300",
                          )}
                        >
                          {stem}
                          <b>{ending}</b>
                        </span>
                      );
                    })}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        Digital Pāḷi Dictionary 어형 변화표
      </p>
    </div>
  );
}

function InflectionList({ id }: { id: number }) {
  const [forms, setForms] = useState<string[] | "error" | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetchInflections(id).then(
      (f) => !cancelled && setForms(f),
      () => !cancelled && setForms("error"),
    );
    return () => {
      cancelled = true;
    };
  }, [id]);
  if (forms === null) return <Skeleton className="h-10 w-full" />;
  if (forms === "error")
    return <p className="t-sub">어형 변화를 불러오지 못했습니다.</p>;
  return (
    <div>
      <h4 className="mb-1 text-sm font-semibold text-muted-foreground">
        어형 {forms.length}개
      </h4>
      <p lang="pi" className="font-pali text-sm leading-relaxed">
        {forms.join(", ")}
      </p>
    </div>
  );
}

/**
 * 영어 풀이 속 빠알리 낱말 — 빠알리 글자(ā ṃ ñ …)가 든 낱말과 어원 괄호 [abhi + joteti] 안의 낱말.
 * 누르면 그 낱말을 사전에서 다시 찾는다 (Digital Pāḷi Reader 의 "Add Word Links to PED Entries")
 */
const PALI_IN_EN =
  /([A-Za-zāīūṃṁṅñṭḍṇḷĀĪŪṂṀṄÑṬḌṆḶ]*[āīūṃṁṅñṭḍṇḷĀĪŪṂṀṄÑṬḌṆḶ][A-Za-zāīūṃṁṅñṭḍṇḷĀĪŪṂṀṄÑṬḌṆḶ]*)/;

function LinkedDefinition({
  text,
  onSearch,
}: {
  text: string;
  onSearch: (word: string) => void;
}) {
  // 어원 괄호 안([…])은 글자 표시가 없어도 빠알리 낱말이다
  const pieces = text.split(/(\[[^\]]*\])/);
  const link = (word: string, key: string) => (
    <button
      key={key}
      type="button"
      lang="pi"
      onClick={() => onSearch(word.toLowerCase())}
      className="rounded-sm text-primary underline decoration-dotted underline-offset-2 hover:bg-brand-soft"
    >
      {word}
    </button>
  );
  return pieces.map((piece, i) => {
    const inBrackets = piece.startsWith("[") && piece.endsWith("]");
    return piece.split(/([A-Za-zāīūṃṁṅñṭḍṇḷĀĪŪṂṀṄÑṬḌṆḶ]+)/).map((w, j) => {
      const key = `${i}-${j}`;
      if (!w || !/^[A-Za-zāīūṃṁṅñṭḍṇḷĀĪŪṂṀṄÑṬḌṆḶ]+$/.test(w)) return w;
      const pali =
        PALI_IN_EN.test(w) ||
        (inBrackets &&
          w.length > 1 &&
          /^[a-zāīūṃṁṅñṭḍṇḷ]+$/.test(w) &&
          !/^(cp|q|v|see|or|and|of|the|to|in)$/.test(w));
      return pali ? link(w, key) : w;
    });
  });
}

function PlainCard({
  entry,
  lang,
  onSearch,
}: {
  entry: PlainEntry;
  lang: string;
  /** 영어 풀이 속 빠알리 낱말을 누르면 다시 찾기 */
  onSearch?: (word: string) => void;
}) {
  return (
    <article className="rounded-xl border bg-card p-4">
      <p lang="pi" className="mb-2 font-bold">
        {entry.headword}
      </p>
      <div className="flex flex-col gap-3">
        {entry.definitions.map((text, i) => (
          <p
            key={i}
            lang={lang}
            className="t-sub whitespace-pre-line wrap-anywhere"
          >
            {onSearch ? (
              <LinkedDefinition text={text} onSearch={onSearch} />
            ) : (
              text
            )}
          </p>
        ))}
      </div>
    </article>
  );
}

/** DPD 가족 하나 — 머리(어근 뜻 등)와 낱말 목록. 낱말을 누르면 그 낱말을 찾는다 */
function FamilyList({
  kind,
  familyKey,
  self,
  onSearch,
}: {
  kind: DpdFamilyKind;
  familyKey: string;
  self: number;
  onSearch?: (word: string) => void;
}) {
  const [family, setFamily] = useState<DpdFamily | null | "error" | undefined>(
    undefined,
  );
  useEffect(() => {
    let cancelled = false;
    fetchDpdFamily(kind, familyKey).then(
      (f) => !cancelled && setFamily(f),
      () => !cancelled && setFamily("error"),
    );
    return () => {
      cancelled = true;
    };
  }, [kind, familyKey]);
  if (family === undefined) return <Skeleton className="h-24 w-full" />;
  if (family === "error" || family === null)
    return <p className="text-sm text-faint">가족 자료를 받지 못했습니다.</p>;
  const title = kind === "root" ? familyKey.split("|")[1] : familyKey;
  const what =
    kind === "root"
      ? "어근"
      : kind === "word"
        ? "낱말"
        : kind === "compound"
          ? "합성어"
          : kind === "idiom"
            ? "숙어"
            : "같은 묶음";
  return (
    <section>
      <p lang="pi" className="mb-2 font-pali text-[15px]">
        <b>{title}</b>{" "}
        {family.head ? (
          <span className="text-muted-foreground">{family.head}</span>
        ) : null}{" "}
        <span className="font-sans text-xs text-faint">
          · {what} 가족 {family.words.length}개
        </span>
      </p>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full border-collapse text-sm">
          <tbody>
            {family.words.map(([id, lemma, pos, meaning]) => (
              <tr
                key={id}
                className={cn(
                  "border-t first:border-t-0 align-top",
                  id === self && "bg-brand-soft",
                )}
              >
                <td
                  lang="pi"
                  className="px-3 py-1.5 font-pali font-semibold whitespace-nowrap"
                >
                  {onSearch && id !== self ? (
                    <button
                      type="button"
                      onClick={() =>
                        onSearch(lemma.replace(/\s+\d+(\.\d+)?$/, ""))
                      }
                      className="text-left text-primary hover:underline"
                    >
                      {lemma}
                    </button>
                  ) : (
                    lemma
                  )}
                </td>
                <td className="px-2 py-1.5 text-xs whitespace-nowrap text-muted-foreground">
                  {pos}
                </td>
                <td className="py-1.5 pr-3">{meaning}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const FREQ_EDITIONS = [
  {
    src: "c",
    name: "CST",
    title: "Chaṭṭha Saṅgāyana Tipiṭaka (미얀마 6차 결집본)",
    cols: ["M", "A", "Ṭ"],
  },
  {
    src: "b",
    name: "BJT",
    title: "Buddha Jayanti Tipiṭaka (스리랑카)",
    cols: ["M", "A"],
  },
  {
    src: "s",
    name: "SYA",
    title: "Syāmaraṭṭha 1927 (태국 왕실본)",
    cols: ["M", "A"],
  },
  {
    src: "m",
    name: "MST",
    title: "Mahāsaṅgīti Tipiṭaka (수따센트럴)",
    cols: ["M"],
  },
] as const;

/** DPD 와 같은 빈도표 — 판본(CST·BJT·SYA·MST) × 경·주석·복주석, 책 묶음별 출현 횟수. 많을수록 진한 색 */
function FrequencyTable({ id }: { id: number }) {
  const [data, setData] = useState<
    { freq: DpdFrequency | null; layout: DpdFreqRow[] } | "error" | null
  >(null);
  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchDpdFrequency(id), fetchDpdFreqLayout()]).then(
      ([freq, layout]) => !cancelled && setData({ freq, layout }),
      () => !cancelled && setData("error"),
    );
    return () => {
      cancelled = true;
    };
  }, [id]);
  if (data === null) return <Skeleton className="h-40 w-full" />;
  if (data === "error")
    return <p className="text-sm text-faint">빈도 자료를 받지 못했습니다.</p>;
  const { freq, layout } = data;
  if (!freq)
    return (
      <p className="text-sm text-faint">
        이 낱말은 합성어 안에서만 나오거나 빈도 자료가 없습니다.
      </p>
    );
  const all = [
    ...freq.c,
    ...(freq.b ?? []),
    ...(freq.s ?? []),
    ...(freq.m ?? []),
  ];
  const max = Math.max(1, ...all);
  const shade = (n: number) =>
    n === 0
      ? 0
      : Math.max(1, Math.ceil((Math.log(n + 1) / Math.log(max + 1)) * 10));
  return (
    <div className="flex flex-col gap-2">
      <p lang="pi" className="font-pali text-[15px]">
        <Rich text={freq.h} />
      </p>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="border-collapse text-right text-xs tabular-nums">
          <thead>
            <tr>
              <th colSpan={2} />
              {FREQ_EDITIONS.map((e, k) => (
                <Fragment key={e.src}>
                  {k ? <th className="w-2" /> : null}
                  <th
                    colSpan={e.cols.length}
                    title={e.title}
                    className="px-1 pt-2 text-center font-bold"
                  >
                    {e.name}
                  </th>
                </Fragment>
              ))}
            </tr>
            <tr>
              <th colSpan={2} />
              {FREQ_EDITIONS.map((e, k) => (
                <Fragment key={e.src}>
                  {k ? <th /> : null}
                  {e.cols.map((c) => (
                    <th
                      key={c}
                      title={
                        {
                          M: "경 (mūla)",
                          A: "주석서 (aṭṭhakathā)",
                          Ṭ: "복주석서 (ṭīkā)",
                        }[c]
                      }
                      className="px-1.5 pb-1 font-semibold text-muted-foreground"
                    >
                      {c}
                    </th>
                  ))}
                </Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            {layout.map((row, r) =>
              row.group ? (
                <tr key={r}>
                  <th
                    rowSpan={row.groupSpan}
                    className="border-t px-1 align-middle text-[10px] font-bold text-muted-foreground [writing-mode:vertical-rl] rotate-180"
                  >
                    {row.group}
                  </th>
                </tr>
              ) : (
                <tr key={r}>
                  <th
                    lang="pi"
                    className="border-t px-2 py-0.5 text-left font-pali font-semibold whitespace-nowrap"
                  >
                    {row.label}
                  </th>
                  {row.cells.map((cell, k) => {
                    if ("gap" in cell) return <td key={k} className="w-2" />;
                    if ("void" in cell) return <td key={k} />;
                    const n = freq[cell.src]?.[cell.i] ?? 0;
                    const g = shade(n);
                    return (
                      <td
                        key={k}
                        rowSpan={cell.rs}
                        className="border border-background px-1.5 py-0.5"
                        style={{
                          backgroundColor: g
                            ? `color-mix(in oklab, var(--color-primary) ${g * 8}%, transparent)`
                            : undefined,
                          color:
                            g >= 7
                              ? "var(--color-primary-foreground)"
                              : undefined,
                        }}
                      >
                        {n || "-"}
                      </td>
                    );
                  })}
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-faint">
        낱말과 그 모든 어형이 각 책 묶음에 나온 횟수예요 (합성어·연음 속에 든
        것은 세지 않음). 출처: Digital Pāḷi Dictionary ·{" "}
        <a
          href="https://digitalpalidictionary.github.io/features/frequency/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          계산 방법
        </a>
      </p>
    </div>
  );
}

/**
 * 낱말 분석 (Digital Pāḷi Reader 의 Analysis 처럼) — 연음·합성으로 붙은 낱말을 나누는 방법들과, 조각마다 DPD 의 짧은 뜻·어미 문법.
 * 나누기는 DPD Splitter 결과(없으면 이 사이트 프로그램), 뜻·문법은 DPD 사전과 어형 변화표.
 */
function AnalysisCard({
  word,
  split,
  onSearch,
}: {
  word: string;
  split: SplitWays;
  onSearch?: (word: string) => void;
}) {
  const [way, setWay] = useState(0);
  const parts = split.ways[Math.min(way, split.ways.length - 1)];
  const [analysis, setAnalysis] = useState<
    { key: string; parts: PartAnalysis[] } | "error" | null
  >(null);
  const key = parts.join("+");
  useEffect(() => {
    let cancelled = false;
    analyzeParts(parts).then(
      (a) => !cancelled && setAnalysis({ key, parts: a }),
      () => !cancelled && setAnalysis("error"),
    );
    return () => {
      cancelled = true;
    };
    // parts 는 key 로 비교한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const ready =
    analysis && analysis !== "error" && analysis.key === key
      ? analysis.parts
      : null;
  return (
    <section className="rounded-2xl border bg-card px-5 py-4 shadow-sm">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold">
          낱말 분석{" "}
          <span className="font-pali text-sm font-normal text-faint">
            Analysis · Splitter
          </span>
        </h3>
        {split.ways.length > 1 ? (
          <div
            role="group"
            aria-label="나누는 방법"
            className="flex flex-wrap gap-1"
          >
            {split.ways.map((w, i) => (
              <button
                key={i}
                type="button"
                aria-pressed={i === way}
                title={w.join(" + ")}
                onClick={() => setWay(i)}
                className={cn(
                  "rounded-md border px-2 py-0.5 text-xs font-bold",
                  i === way
                    ? "border-transparent bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-hover",
                )}
              >
                {`나눔 ${i + 1}`}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <p
        lang="pi"
        className="font-pali text-lg font-bold text-amber-800 dark:text-amber-300"
      >
        {word}
      </p>
      <p
        lang="pi"
        className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 font-pali text-lg"
      >
        {parts.map((p, i) => (
          <Fragment key={i}>
            {i ? <span className="text-faint">+</span> : null}
            <span>{p}</span>
          </Fragment>
        ))}
      </p>
      {ready ? (
        <div className="mt-3 overflow-x-auto rounded-xl border">
          <table className="w-full border-collapse text-sm">
            <tbody>
              {ready.map(({ part, entries }, i) => (
                <tr key={i} className="border-t align-top first:border-t-0">
                  <th
                    lang="pi"
                    className="w-28 bg-gray-50 px-3 py-2 text-left font-pali font-bold whitespace-nowrap dark:bg-muted"
                  >
                    {part}
                  </th>
                  <td className="px-3 py-2">
                    {entries.length === 0 ? (
                      <span className="text-faint">DPD 에 없는 조각</span>
                    ) : (
                      <ul className="flex flex-col gap-1">
                        {entries.map(({ entry, grammar }) => (
                          <li key={entry.id}>
                            {onSearch ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onSearch(
                                    entry.lemma.replace(/\s+\d+(\.\d+)?$/, ""),
                                  )
                                }
                                className="font-pali font-semibold text-primary hover:underline"
                              >
                                {entry.lemma}
                              </button>
                            ) : (
                              <span className="font-pali font-semibold">
                                {entry.lemma}
                              </span>
                            )}{" "}
                            <span className="text-xs text-muted-foreground">
                              {entry.pos}.
                            </span>{" "}
                            <span>
                              {(entry.meaning1 || entry.meaning2).replace(
                                /<[^>]+>/g,
                                "",
                              )}
                            </span>
                            {grammar.length ? (
                              <span className="ml-1 rounded bg-brand-soft px-1.5 py-0.5 text-xs font-semibold text-primary">
                                {[...new Set(grammar)].join(" · ")}
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : analysis === "error" ? (
        <p className="mt-2 text-sm text-faint">
          조각의 뜻을 불러오지 못했습니다.
        </p>
      ) : (
        <Skeleton className="mt-3 h-20 w-full" />
      )}
      <p className="t-meta mt-2 border-t pt-2">
        {split.byDpd
          ? "나누기: DPD Splitter (프로그램이 만든 결과라 틀릴 수 있어요) · 뜻·문법: DPD"
          : "나누기: 이 사이트 프로그램이 연음 규칙으로 자동으로 나눈 것이라 틀릴 수 있어요 · 뜻·문법: DPD"}
        . 표제어를 누르면 그 낱말을 찾아요.
      </p>
    </section>
  );
}
