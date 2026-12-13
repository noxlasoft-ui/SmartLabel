#!/usr/bin/env python3
"""Assemble the static SmartLabel app without copying the source inventory."""

from __future__ import annotations

import argparse
import shutil
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SITE_FILES = (
    "index.html",
    "styles.css",
    "app.js",
    "catalogo_db.js",
    "service-worker.js",
    "manifest.webmanifest",
    "icon.svg",
    "icons/smartlabel-192.png",
    "icons/smartlabel-512.png",
    "logo-coisa.png",
    "smartlabel-silent-print.bat",
    "vendor/JsBarcode.all.min.js",
    "vendor/JsBarcode.LICENSE",
)


def build(output: Path) -> int:
    missing = [name for name in SITE_FILES if not (ROOT / name).is_file()]
    if missing:
        raise FileNotFoundError(f"Faltan archivos del sitio: {', '.join(missing)}")
    for name in SITE_FILES:
        destination = output / name
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / name, destination)
    return len(SITE_FILES)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist")
    args = parser.parse_args()
    copied = build(args.output.resolve())
    print(f"Sitio preparado: {copied} archivos -> {args.output.resolve()}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
