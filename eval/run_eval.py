"""Measure BridgeAI on the golden set. Run from the `backend` folder:

    python ../eval/run_eval.py ai       # uses your Gemini key and quota
    python ../eval/run_eval.py report   # re-mark the saved replies, no AI calls
    python ../eval/run_eval.py ocr      # needs Tesseract (the Docker image)

Replies are saved in eval/.cache, so an interrupted run continues where it stopped.
"""

import argparse
import json
import os
import statistics
import sys
import time
from datetime import date
from io import BytesIO
from pathlib import Path

HERE = Path(__file__).parent
sys.path[:0] = [str(HERE), str(HERE.parent / "backend"), os.getcwd()]

from fastapi.testclient import TestClient  # noqa: E402
from scoring import (  # noqa: E402
    character_error_rate,
    load_documents,
    score_analysis,
    score_answer,
)

from app.ai.prompts import VERSION  # noqa: E402
from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402
from app.pipeline.segment import segment_pages  # noqa: E402

CACHE = HERE / ".cache"


class Runner:
    def __init__(self, pause: float):
        self.settings = Settings(rate_limit="10000/minute")
        self.client = TestClient(create_app(self.settings))
        self.pause = pause
        CACHE.mkdir(exist_ok=True)

    def call(self, key: str, path: str, body: dict) -> dict | None:
        """One saved or fresh API call. Waits and retries when the model is busy."""
        saved = CACHE / f"{VERSION}-{key}.json"
        if saved.exists():
            return json.loads(saved.read_text(encoding="utf-8"))
        for attempt in range(4):
            time.sleep(self.pause)
            started = time.time()
            response = self.client.post(path, json=body)
            seconds = time.time() - started
            if path == "/api/ask" and response.status_code == 200:
                last = json.loads(response.text.splitlines()[-1])
                data = last.get("answer")
                code = last.get("error", {}).get("code")
            else:
                data = response.json() if response.status_code == 200 else None
                code = None if data else response.json()["error"]["code"]
            if data is not None:
                record = {"data": data, "seconds": round(seconds, 1)}
                saved.write_text(json.dumps(record, ensure_ascii=False), encoding="utf-8")
                return record
            print(f"  {key}: {code}, waiting", flush=True)
            if code not in {"RATE_LIMITED", "AI_UNAVAILABLE", "AI_BAD_OUTPUT"}:
                break
            time.sleep(30 * (attempt + 1))
        return None

    def run(self) -> None:
        for doc in load_documents():
            segments = segment_pages([(1, doc["text"])])
            record = self.call(
                f"{doc['id']}-analyze",
                "/api/analyze",
                {"pages": [{"number": 1, "text": doc["text"]}], "lang": doc["lang"]},
            )
            print(doc["id"], "analyze", "ok" if record else "FAILED", flush=True)
            wire = [s.model_dump(by_alias=True) for s in segments]
            for number, question in enumerate(doc["answerable"] + doc["unanswerable"]):
                text = question["q"] if isinstance(question, dict) else question
                self.call(
                    f"{doc['id']}-ask{number}",
                    "/api/ask",
                    {"segments": wire, "question": text, "lang": doc["lang"]},
                )
            if doc["lang"] == "en" and record:
                for target in ("kn", "hi"):
                    self.call(
                        f"{doc['id']}-to-{target}",
                        "/api/translate",
                        {"analysis": record["data"]["analysis"], "target": target},
                    )


def load(key: str) -> dict | None:
    saved = CACHE / f"{VERSION}-{key}.json"
    return json.loads(saved.read_text(encoding="utf-8")) if saved.exists() else None


def share(done: int, total: int) -> str:
    return f"{done}/{total} ({done / total:.0%})" if total else "none to find"


def percentiles(values: list[float]) -> str:
    if not values:
        return "not measured"
    ordered = sorted(values)
    p95 = ordered[min(len(ordered) - 1, round(0.95 * (len(ordered) - 1)))]
    return f"p50 {statistics.median(ordered):.1f} s, p95 {p95:.1f} s (n={len(ordered)})"


def report() -> str:
    totals: dict[str, int] = {}
    rows, problems, times = [], [], {"analyze": [], "ask": [], "translate": []}
    qa = {True: [0, 0], False: [0, 0]}
    unverified_right = 0
    for doc in load_documents():
        record = load(f"{doc['id']}-analyze")
        if not record:
            problems.append(f"{doc['id']}: no analysis (not run, or the model failed)")
            continue
        times["analyze"].append(record["seconds"])
        mark = score_analysis(doc, record["data"])
        for key, value in mark.items():
            if isinstance(value, int) and not isinstance(value, bool):
                totals[key] = totals.get(key, 0) + value
        totals["documents"] = totals.get("documents", 0) + 1
        totals["traps"] = totals.get("traps", 0) + mark["trap_caught"]
        for text in mark["unflagged_wrong"]:
            problems.append(f"{doc['id']}: UNFLAGGED wrong date or amount: {text}")
        if not mark["trap_caught"]:
            problems.append(f"{doc['id']}: planted '{doc['trap']['kind']}' not flagged")
        totals["unflagged"] = totals.get("unflagged", 0) + len(mark["unflagged_wrong"])
        rows.append(
            f"| {doc['id']} | {mark['dates_found']}/{mark['dates_total']} | "
            f"{mark['amounts_found']}/{mark['amounts_total']} | "
            f"{mark['mentions_found']}/{mark['mentions_total']} | "
            f"{mark['citations_ok']}/{mark['citations_total']} | "
            f"{'yes' if mark['trap_caught'] else 'NO'} |"
        )
        for number, question in enumerate(doc["answerable"] + doc["unanswerable"]):
            reply = load(f"{doc['id']}-ask{number}")
            if not reply:
                continue
            times["ask"].append(reply["seconds"])
            result = score_answer(doc, question, reply["data"])
            qa[result["answerable"]][0] += result["right"]
            qa[result["answerable"]][1] += 1
            unverified_right += result["right"] and result.get("verified") is False
            if not result["right"]:
                asked = question["q"] if isinstance(question, dict) else question
                got = reply["data"]["text"][:100] or "(said it is not in the document)"
                problems.append(f"{doc['id']}: question '{asked}' -> {got}")
        for target in ("kn", "hi"):
            translated = load(f"{doc['id']}-to-{target}")
            if translated:
                times["translate"].append(translated["seconds"])

    t = totals
    summary = [
        f"| Documents explained | {t.get('documents', 0)}/{len(load_documents())} |",
        f"| Dates found | {share(t.get('dates_found', 0), t.get('dates_total', 0))} |",
        f"| Amounts found | {share(t.get('amounts_found', 0), t.get('amounts_total', 0))} |",
        "| Required items found | "
        f"{share(t.get('mentions_found', 0), t.get('mentions_total', 0))} |",
        "| Citations that match the document | "
        f"{share(t.get('citations_ok', 0), t.get('citations_total', 0))} |",
        f"| **Wrong date or amount shown without a warning** | **{t.get('unflagged', 0)}** |",
        f"| Wrong values that did carry a warning | {t.get('wrong_but_flagged', 0)} |",
        f"| Planted difficulties flagged | {share(t.get('traps', 0), t.get('documents', 0))} |",
        f"| Answerable questions answered correctly | {share(*qa[True])} |",
        f"| Unanswerable questions declined | {share(*qa[False])} |",
        f"| Correct answers that still showed a warning | {unverified_right} |",
        f"| Explain time | {percentiles(times['analyze'])} |",
        f"| Question time | {percentiles(times['ask'])} |",
        f"| Translate time | {percentiles(times['translate'])} |",
    ]
    settings = Settings()
    return "\n".join(
        [
            "# Evaluation report",
            "",
            f"Run: {date.today()} · prompt `{VERSION}` · model `{settings.gemini_model}`"
            f" (fallback `{settings.gemini_fallback_models or 'none'}`)",
            "",
            "12 invented documents (4 situations in 3 languages). Small and written by the",
            "developers, so it finds faults; it does not prove real-world accuracy.",
            "Times include waiting inside the server for a busy model.",
            "",
            "| Measure | Result |",
            "|---|---|",
            *summary,
            "",
            "## By document",
            "",
            "| Document | Dates | Amounts | Items | Citations | Difficulty flagged |",
            "|---|---|---|---|---|---|",
            *rows,
            "",
            "## Problems found",
            "",
            *([f"- {p}" for p in problems] or ["- none"]),
            "",
        ]
    )


def ocr() -> None:
    from PIL import Image, ImageDraw, ImageFilter, ImageFont

    fonts = Path("/usr/share/fonts/truetype/noto")
    names = {
        "en": None,
        "kn": "NotoSansKannada-Regular.ttf",
        "hi": "NotoSansDevanagari-Regular.ttf",
    }
    client = TestClient(create_app(Settings(rate_limit="10000/minute")))
    rates: dict[tuple[str, str], list[float]] = {}
    for doc in load_documents():
        name = names[doc["lang"]]
        face = ImageFont.truetype(str(fonts / name), 38) if name else ImageFont.load_default(38)
        clean = Image.new("RGB", (1500, 2000), "white")
        draw = ImageDraw.Draw(clean)
        lines = []
        for line in doc["text"].split("\n"):
            words, current = line.split(), ""
            for word in words:  # wrap to the page width
                if draw.textlength(f"{current} {word}", font=face) > 1340:
                    lines.append(current)
                    current = word
                else:
                    current = f"{current} {word}".strip()
            lines.append(current)
        for index, line in enumerate(lines):
            draw.text((80, 100 + index * 76), line, fill="black", font=face)
        # A rough stand-in for a phone photo: tilted, soft, greyer paper
        photo = clean.rotate(2.5, expand=True, fillcolor=(225, 222, 215))
        photo = photo.filter(ImageFilter.GaussianBlur(1.2)).point(lambda v: int(v * 0.85))
        for kind, image in (("clean", clean), ("photo-like", photo)):
            out = BytesIO()
            image.save(out, "JPEG", quality=70)
            response = client.post("/api/extract", files=[("files", ("a.jpg", out.getvalue()))])
            text = response.json()["pages"][0]["text"]
            rates.setdefault((doc["lang"], kind), []).append(
                character_error_rate("\n".join(lines), text)
            )
    for (lang, kind), values in sorted(rates.items()):
        print(
            f"::notice title=OCR character error rate::{lang} {kind}: "
            f"mean {statistics.mean(values):.1%}, worst {max(values):.1%}"
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("stage", choices=["ai", "report", "ocr"])
    parser.add_argument("--pause", type=float, default=6.0, help="seconds between AI calls")
    args = parser.parse_args()
    if args.stage == "ocr":
        ocr()
    else:
        if args.stage == "ai":
            Runner(args.pause).run()
        text = report()
        (HERE / "report.md").write_text(text, encoding="utf-8", newline="\n")
        print(text)
