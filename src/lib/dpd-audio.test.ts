import { describe, expect, it } from "vitest";
import { dpdAudioUrl, lemmaClean } from "./dpd-audio";

describe("DPD 발음 주소", () => {
  it("표제어 번호를 뗀다", () => {
    expect(lemmaClean("dhamma 1.01")).toBe("dhamma");
    expect(lemmaClean("bhikkhu 1")).toBe("bhikkhu");
    expect(lemmaClean("evaṃ me sutaṃ")).toBe("evaṃ me sutaṃ");
  });
  it("발음 기호를 주소에 맞게 바꾼다", () => {
    expect(dpdAudioUrl("saṅgha 1.1", "m")).toBe(
      "/audio/dpd/m/sa%E1%B9%85gha.mp3",
    );
    expect(dpdAudioUrl("evaṃ me sutaṃ", "f")).toBe(
      "/audio/dpd/f/eva%E1%B9%83%20me%20suta%E1%B9%83.mp3",
    );
  });
  it("분해된 글자(NFD)도 같은 주소", () => {
    expect(dpdAudioUrl("saṅgha".normalize("NFD"), "m")).toBe(
      dpdAudioUrl("saṅgha", "m"),
    );
  });
});
