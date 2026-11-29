"""Record real model replies for the built-in samples, for demo mode.

Run from the backend folder:  python -m scripts.make_demo
Uses your Gemini key and about 60 calls. Replies already recorded are not asked for again,
so an interrupted run can be started once more. Delete the output file to record afresh.
"""

import json
import re
import sys
import time
from datetime import date
from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

FRONTEND = Path(__file__).resolve().parents[2] / "frontend" / "src"
OUTPUT = FRONTEND / "features" / "demo" / "data.json"
LANGS = ["en", "kn", "hi"]
PAUSE = 5.0


def samples() -> list[tuple[str, str, str]]:
    source = (FRONTEND / "features" / "capture" / "samples.ts").read_text(encoding="utf-8")
    return re.findall(r'id: "(\w+)",\s*lang: "(\w+)",\s*text: `(.*?)`', source, re.S)


def suggestions(lang: str) -> list[str]:
    words = json.loads((FRONTEND / "i18n" / f"{lang}.json").read_text(encoding="utf-8"))
    return list(words["ask"]["suggest"].values())


class Recorder:
    def __init__(self) -> None:
        self.settings = Settings(rate_limit="1000/minute")
        self.client = TestClient(create_app(self.settings))
        self.data = json.loads(OUTPUT.read_text(encoding="utf-8")) if OUTPUT.exists() else {}
        self.data.setdefault("samples", {})
        self.data["recorded"] = str(date.today())

    def save(self) -> None:
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        text = json.dumps(self.data, ensure_ascii=False, indent=1) + "\n"
        OUTPUT.write_text(text, encoding="utf-8", newline="\n")

    def post(self, path: str, body: dict):
        for attempt in range(4):
            time.sleep(PAUSE + attempt * 30)
            response = self.client.post(path, json=body)
            if path == "/api/ask" and response.status_code == 200:
                last = json.loads(response.text.splitlines()[-1])
                if last["type"] == "answer":
                    return last["answer"]
            elif response.status_code == 200:
                return response.json()
            print("  retrying", path, response.status_code, flush=True)
        sys.exit("The model kept failing. Run again later.")

    def record(self) -> None:
        for ident, lang, text in samples():
            entry = self.data["samples"].setdefault(ident, {})
            if entry.get("text") != text:
                entry.clear()
                entry.update(lang=lang, text=text, analyses={}, answers={})
            if lang not in entry["analyses"]:
                body = {"pages": [{"number": 1, "text": text}], "lang": lang}
                result = self.post("/api/analyze", body)
                entry["segments"] = result["segments"]
                entry["analyses"][lang] = result["analysis"]
                self.save()
                print(ident, "explained", flush=True)
            for target in LANGS:
                if target not in entry["analyses"]:
                    body = {"analysis": entry["analyses"][lang], "target": target}
                    entry["analyses"][target] = self.post("/api/translate", body)
                    self.save()
                    print(ident, "translated", target, flush=True)
            for target in LANGS:
                answers = entry["answers"].setdefault(target, {})
                for question in suggestions(target):
                    if question in answers:
                        continue
                    body = {"segments": entry["segments"], "question": question, "lang": target}
                    answers[question] = self.post("/api/ask", body)
                    self.save()
                print(ident, "answered", target, flush=True)


if __name__ == "__main__":
    Recorder().record()
