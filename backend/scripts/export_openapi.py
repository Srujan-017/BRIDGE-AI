"""Write frontend/openapi.json from the Pydantic models.

Also adds the data contracts that no endpoint returns yet, so the frontend can be built
against them. Run from the backend folder:  python -m scripts.export_openapi
"""

import json
import sys
from pathlib import Path

from pydantic.json_schema import models_json_schema

from app.api.events import EVENT_MODELS
from app.config import Settings
from app.main import create_app
from app.schemas import CONTRACT_MODELS

DEFAULT_OUTPUT = Path(__file__).resolve().parents[2] / "frontend" / "openapi.json"


def build_schema() -> dict:
    # Ignore any local .env so the output is the same on every machine
    schema = create_app(Settings(_env_file=None)).openapi()
    _, contracts = models_json_schema(
        [(model, "serialization") for model in (*CONTRACT_MODELS, *EVENT_MODELS)],
        ref_template="#/components/schemas/{model}",
    )
    components = schema.setdefault("components", {}).setdefault("schemas", {})
    for name, definition in contracts["$defs"].items():
        components.setdefault(name, definition)
    schema["components"]["schemas"] = dict(sorted(components.items()))
    return schema


def main() -> None:
    output = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_OUTPUT
    output.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(build_schema(), indent=2, ensure_ascii=False) + "\n"
    output.write_text(text, encoding="utf-8", newline="\n")
    print(f"Wrote {output.name}")


if __name__ == "__main__":
    main()
