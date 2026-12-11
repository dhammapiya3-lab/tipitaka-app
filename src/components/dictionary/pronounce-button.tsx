"use client";

import { Loader2, Volume2, VolumeX } from "lucide-react";
import { useRef, useState } from "react";
import { type DpdVoice, dpdAudioUrl } from "@/lib/dpd-audio";
import { cn } from "@/lib/utils";

const VOICES: { voice: DpdVoice; label: string; name: string }[] = [
  { voice: "m", label: "남", name: "남자 목소리" },
  { voice: "f", label: "여", name: "여자 목소리" },
];

/**
 * DPD 표제어 발음 (Bhashini 기계 음성, CC BY-NC-SA 4.0) — 누를 때만 받는다.
 * 발음이 없거나 받지 못하면 그 단추를 "없음"으로 바꾼다.
 */
export function PronounceButtons({ lemma }: { lemma: string }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<
    Partial<Record<DpdVoice, "loading" | "playing" | "missing">>
  >({});

  const play = (voice: DpdVoice) => {
    audio.current?.pause();
    const a = new Audio(dpdAudioUrl(lemma, voice));
    audio.current = a;
    setState((s) => ({ ...s, [voice]: "loading" }));
    a.onplaying = () => setState((s) => ({ ...s, [voice]: "playing" }));
    a.onended = () => setState((s) => ({ ...s, [voice]: undefined }));
    a.onerror = () => setState((s) => ({ ...s, [voice]: "missing" }));
    a.play().catch(() => setState((s) => ({ ...s, [voice]: "missing" })));
  };

  return (
    <span className="inline-flex items-center gap-1 align-middle">
      {VOICES.map(({ voice, label, name }) => {
        const st = state[voice];
        const missing = st === "missing";
        return (
          <button
            key={voice}
            type="button"
            disabled={missing}
            onClick={() => play(voice)}
            aria-label={missing ? `${name} 발음 없음` : `${name}로 발음 듣기`}
            title={
              missing
                ? "이 낱말은 발음이 없습니다"
                : `발음 듣기 (${name}, DPD 기계 음성)`
            }
            className={cn(
              "inline-flex h-7 items-center gap-0.5 rounded-full border px-2 font-sans text-xs font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              missing
                ? "border-border text-faint"
                : st === "playing"
                  ? "border-primary bg-brand-soft text-primary"
                  : "border-border text-muted-foreground hover:border-primary hover:text-primary",
            )}
          >
            {st === "loading" ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
            ) : missing ? (
              <VolumeX className="size-3.5" aria-hidden />
            ) : (
              <Volume2 className="size-3.5" aria-hidden />
            )}
            {label}
          </button>
        );
      })}
    </span>
  );
}
