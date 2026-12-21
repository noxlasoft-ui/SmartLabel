from __future__ import annotations

import json
import re
import tempfile
import unittest
from pathlib import Path

import exportar_inventario as exporter


ROOT = Path(__file__).resolve().parents[1]


def write_xml(path: Path, records: str) -> None:
    path.write_text(f"<ReporteStellar>{records}</ReporteStellar>", encoding="utf-8")


def record(code: str, name: str, price: str = "12.67", tax: str = "16", active: str = "1") -> str:
    return (
        "<Registro>"
        f"<CodigoDelProducto>{code}</CodigoDelProducto>"
        f"<Descripcion>{name}</Descripcion>"
        f"<Precio1>{price}</Precio1>"
        f"<Impuesto1>{tax}</Impuesto1>"
        "<Impuesto2>0</Impuesto2><Impuesto3>0</Impuesto3>"
        f"<Activo>{active}</Activo>"
        "</Registro>"
    )


class InventoryExportTests(unittest.TestCase):
    def test_preserves_leading_zeroes_and_adds_price_one_tax(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "inventory.xml"
            write_xml(path, record("000001", "Producto", "12.67", "16"))

            products = exporter.load_products(path)

        self.assertEqual(products, [{
            "codigo": "000001",
            "name": "Producto",
            "size": "",
            "price": 14.7,
        }])

    def test_skips_missing_fields_and_inactive_products(self) -> None:
        rows = (
            record("", "Sin código")
            + record("000002", "")
            + record("000003", "Inactivo", active="0")
            + record("000004", "Válido")
        )
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "inventory.xml"
            write_xml(path, rows)

            products = exporter.load_products(path)

        self.assertEqual([product["codigo"] for product in products], ["000004"])

    def test_duplicate_codes_are_rejected(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "inventory.xml"
            write_xml(path, record("000005", "Uno") + record("000005", "Dos"))

            with self.assertRaisesRegex(exporter.CatalogError, "duplicado"):
                exporter.load_products(path)

    def test_unsafe_doctype_is_rejected(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "inventory.xml"
            path.write_text(
                '<!DOCTYPE inventory [<!ENTITY x "expansion">]>'
                f"<ReporteStellar>{record('000006', '&x;')}</ReporteStellar>",
                encoding="utf-8",
            )

            with self.assertRaisesRegex(exporter.CatalogError, "no es valido"):
                exporter.load_products(path)

    def test_catalog_output_is_javascript_and_escapes_markup(self) -> None:
        product = {"codigo": "000007", "name": "</script>&", "size": "", "price": 1.25}
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "catalogo_db.js"
            exporter.write_catalog([product], output)
            content = output.read_text(encoding="utf-8")

        match = re.search(r"const catalogoStellar = (.*);\n$", content, re.DOTALL)
        self.assertIsNotNone(match)
        self.assertNotIn("</script>", content.lower())
        self.assertEqual(json.loads(match.group(1)), [product])

    def test_checked_in_inventory_yields_expected_catalog(self) -> None:
        products = exporter.load_products(ROOT / "INVENTARIO.xml")

        self.assertGreater(len(products), 0)
        self.assertGreaterEqual(len(products), 2533)
        self.assertEqual(products[0]["codigo"], "000001")
        self.assertEqual(products[0]["name"], "1000MLT TERMO DEPORTIVO")
        self.assertEqual(products[0]["price"], 14.7)
        self.assertEqual(products[1]["codigo"], "000002")


if __name__ == "__main__":
    unittest.main()
