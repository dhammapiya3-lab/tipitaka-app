"""DPD 발음 음성 — dpd_audio.db(SQLite) 안의 mp3 를 낱말마다 파일로 꺼낸다.

  python3 -I scripts/dpd-audio-export.py <dpd_audio.db> <나갈 폴더>
  → <나갈 폴더>/m/<낱말>.mp3   남자 목소리 (male1, 없으면 female1) — DPD 사이트의 gender=male 과 같은 고르기
    <나갈 폴더>/f/<낱말>.mp3   여자 목소리 (female1, 없으면 male1) — DPD 사이트의 gender=female 과 같은 고르기
    <나갈 폴더>/index.tsv       낱말 · 남자 · 여자 (꺼낸 것 확인용)

자료: github.com/digitalpalidictionary/dpd-audio 릴리스의 dpd_audio_<판>.tar.gz (약 1GB).
      표 dpd_audio(lemma_clean, male1, male2, female1) — dpd-db 의 audio/db/models.py.
      Bhashini(인도 정부 AI 음성)로 만든 기계 음성. 이용 조건 CC BY-NC-SA 4.0 (DPD 와 같음).
낱말 이름은 lemma_clean(표제어에서 " 1.01" 같은 번호를 뗀 것) 그대로, 유니코드 NFC 로 맞춘다.
이 스크립트는 GitHub Actions(.github/workflows/dpd-audio-upload.yml)가 돌린다.
"""
import os, sqlite3, sys, unicodedata

db, out = sys.argv[1], sys.argv[2]
for d in ("m", "f"):
    os.makedirs(os.path.join(out, d), exist_ok=True)
con = sqlite3.connect(db)
n = {"rows": 0, "m": 0, "f": 0, "skip": 0}
with open(os.path.join(out, "index.tsv"), "w", encoding="utf-8") as idx:
    idx.write("lemma_clean\tmale\tfemale\n")
    for lemma, m1, m2, f1 in con.execute("SELECT lemma_clean, male1, male2, female1 FROM dpd_audio"):
        n["rows"] += 1
        name = unicodedata.normalize("NFC", lemma or "").strip()
        # 파일 이름으로 쓸 수 없는 글자(빗금, 맨 앞 점)가 있으면 건너뛰고 센다
        if not name or "/" in name or name.startswith("."):
            n["skip"] += 1
            continue
        male = m1 or f1
        female = f1 or m1
        for d, blob in (("m", male), ("f", female)):
            if blob:
                with open(os.path.join(out, d, name + ".mp3"), "wb") as fh:
                    fh.write(blob)
                n[d] += 1
        idx.write(f"{name}\t{int(bool(male))}\t{int(bool(female))}\n")
print(f"낱말 {n['rows']:,}줄 · 남자 {n['m']:,} · 여자 {n['f']:,} · 건너뜀 {n['skip']:,}")
