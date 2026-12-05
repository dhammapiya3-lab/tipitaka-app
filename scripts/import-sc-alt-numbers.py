"""
수따센따(SuttaCentral) 옛 경 번호 → content/sc-alt-numbers.json

    python3 -I scripts/import-sc-alt-numbers.py <sc-data 폴더>

- 원본: github.com/suttacentral/sc-data  structure/text_extra_info.json 의 alt_acronym
  (수따센따 화면에서 새 번호 옆에 보이는 옛 번호. 예: sn35.238 → "SN 35.197")
- 빠알리 경(상윳따·앙굿따라·이띠웃따까)만 가져온다. 값은 수따센따에 적힌 그대로 둔다.
- 우리 경 번호에 붙이는 일은 scripts/build-content.ts 가 한다 (경 묶음이 다른 곳은 거기서 앞뒤 번호를 합친다).
"""

import json
import re
import subprocess
import sys
from pathlib import Path


def main() -> None:
    root = Path(sys.argv[1] if len(sys.argv) > 1 else "/home/claude/refs6/sc-data")
    rows = json.loads((root / "structure" / "text_extra_info.json").read_text(encoding="utf-8"))
    alt = {
        r["uid"]: r["alt_acronym"]
        for r in rows
        if r.get("alt_acronym") and re.match(r"^(sn|an|iti)\d", r["uid"])
    }
    commit = subprocess.run(
        ["git", "-C", str(root), "log", "-1", "--format=%H %cs"], capture_output=True, text=True, check=True
    ).stdout.split()
    out = {
        "source": "github.com/suttacentral/sc-data structure/text_extra_info.json (alt_acronym)",
        "commit": commit[0],
        "date": commit[1],
        "alt": dict(sorted(alt.items())),
    }
    dest = Path(__file__).resolve().parent.parent / "content" / "sc-alt-numbers.json"
    dest.write_text(json.dumps(out, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
    print(f"옛 번호 {len(alt)}개 → {dest.name}")


if __name__ == "__main__":
    main()
