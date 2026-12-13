#!/usr/bin/env python3
"""Convert a Stellar product XML report into the catalog used by index.html."""

from __future__ import annotations

import argparse
import json
import os
import sys
import tempfile
from defusedxml import ElementTree as ET
from defusedxml.common import DefusedXmlException
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from pathlib import Path
from typing import Any, Dict, List, Optional, Set


CENT = Decimal("0.01")
PRICE_FIELDS = ("Precio1",)
TAX_FIELDS = ("Impuesto1", "Impuesto2", "Impuesto3")


class CatalogError(Exception):
    """Raised when an export cannot be converted without losing data."""


def _text(record: ET.Element, field: str) -> str:
    value = record.findtext(field, default="")
    return value.strip() if value else ""


def _decimal(value: str, field: str, code: str) -> Decimal:
    try:
        amount = Decimal(value or "0")
    except InvalidOperation as exc:
        raise CatalogError(f"Precio/impuesto invalido en el producto {code!r} ({field}={value!r}).") from exc
    if not amount.is_finite() or amount < 0:
        raise CatalogError(f"Precio/impuesto fuera de rango en el producto {code!r} ({field}={value!r}).")
    return amount


def _map_record(record: ET.Element) -> Optional[Dict[str, Any]]:
    code = _text(record, "CodigoDelProducto")
    name = _text(record, "Descripcion")
    if not code or not name or _text(record, "Activo") == "0":
        return None

    base_price = _decimal(_text(record, PRICE_FIELDS[0]), PRICE_FIELDS[0], code)
    tax_rate = sum((_decimal(_text(record, field), field, code) for field in TAX_FIELDS), Decimal("0"))
    price = (base_price * (Decimal("1") + tax_rate / Decimal("100"))).quantize(
        CENT, rounding=ROUND_HALF_UP
    )

    return {
        "codigo": code,
        "name": name,
        "size": "",
        "price": float(price),
    }


def load_products(xml_path: Path) -> List[Dict[str, Any]]:
    if not xml_path.is_file():
        raise CatalogError(f"No se encontro el archivo de inventario: {xml_path}")
    if xml_path.stat().st_size == 0:
        raise CatalogError(f"El archivo de inventario esta vacio: {xml_path}")

    products: List[Dict[str, Any]] = []
    seen_codes: Set[str] = set()
    try:
        for _, record in ET.iterparse(xml_path, events=("end",)):
            if record.tag.rsplit("}", 1)[-1] == "Registro":
                product = _map_record(record)
                if product:
                    code = product["codigo"]
                    if code in seen_codes:
                        raise CatalogError(f"Codigo de producto duplicado en el XML: {code}")
                    seen_codes.add(code)
                    products.append(product)
                record.clear()
    except (ET.ParseError, DefusedXmlException) as exc:
        raise CatalogError(f"El XML de Stellar no es valido: {exc}") from exc

    if not products:
        raise CatalogError("El XML no contiene productos activos con codigo y descripcion.")
    return products


def write_catalog(products: List[Dict[str, Any]], output_path: Path) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    json_data = json.dumps(products, ensure_ascii=False, indent=2)
    for char, escaped in (("<", "\\u003c"), (">", "\\u003e"), ("&", "\\u0026")):
        json_data = json_data.replace(char, escaped)
    content = "// Generado por exportar_inventario.py; no editar manualmente.\n"
    content += f"const catalogoStellar = {json_data};\n"

    temporary_path: Optional[Path] = None
    try:
        with tempfile.NamedTemporaryFile(
            "w", encoding="utf-8", newline="\n", dir=output_path.parent,
            prefix=f".{output_path.name}.", suffix=".tmp", delete=False
        ) as temporary:
            temporary.write(content)
            temporary.flush()
            os.fsync(temporary.fileno())
            temporary_path = Path(temporary.name)
        os.replace(temporary_path, output_path)
    finally:
        if temporary_path and temporary_path.exists():
            temporary_path.unlink()


def main(argv: Optional[List[str]] = None) -> int:
    app_dir = Path(__file__).resolve().parent
    parser = argparse.ArgumentParser(description="Genera catalogo_db.js desde un XML de Stellar.")
    parser.add_argument("--input", type=Path, default=app_dir / "INVENTARIO.xml")
    parser.add_argument("--output", type=Path, default=app_dir / "catalogo_db.js")
    args = parser.parse_args(argv)

    try:
        products = load_products(args.input)
        write_catalog(products, args.output)
    except (CatalogError, OSError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1

    print(f"Catalogo actualizado: {len(products)} productos -> {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
