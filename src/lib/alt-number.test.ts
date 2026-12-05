import { describe, expect, it } from "vitest";
import { joinAltNumbers } from "@/lib/alt-number";

describe("joinAltNumbers", () => {
  it("첫·끝 옛 번호를 합친다", () => {
    expect(joinAltNumbers("SN 35.168a", "SN 35.168c")).toBe("SN 35.168a–c");
    expect(joinAltNumbers("AN 1.1.1", "AN 1.1.10")).toBe("AN 1.1.1–10");
    expect(joinAltNumbers("AN 1.8.1", "AN 1.9.1")).toBe("AN 1.8.1–9.1");
  });
  it("범위로 적힌 옛 번호는 앞쪽의 시작·끝쪽의 끝을 쓴다", () => {
    expect(joinAltNumbers("AN 1.20.2", "AN 1.20.143–182")).toBe(
      "AN 1.20.2–182",
    );
    expect(joinAltNumbers("AN 3.151", "AN 3.152")).toBe("AN 3.151–152");
  });
});
