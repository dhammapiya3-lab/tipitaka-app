/**
 * DPD 발음 음성 주소 — 음성은 사이트 파일이 아니라 R2 에 있고,
 * functions/audio/dpd/[[path]].js 가 같은 주소(/audio/dpd/…)로 보내 준다.
 */
export type DpdVoice = "m" | "f";

/**
 * 발음 단추를 보일지 — R2 에 음성을 올리고(.github/workflows/dpd-audio-upload.yml)
 * Pages 에 버킷 바인딩(DPD_AUDIO)을 단 뒤 true 로 바꾼다.
 */
export const DPD_AUDIO_ENABLED = false;

/** DPD 의 lemma_clean — 표제어에서 " 1.01" 같은 번호를 뗀 것 (dpd-db db/models.py 와 같은 규칙) */
export function lemmaClean(lemma: string): string {
  return lemma.replace(/ \d.*$/, "");
}

/** 표제어의 발음 mp3 주소 (m 남자, f 여자) */
export function dpdAudioUrl(lemma: string, voice: DpdVoice): string {
  const word = lemmaClean(lemma).normalize("NFC");
  return `/audio/dpd/${voice}/${encodeURIComponent(word)}.mp3`;
}
