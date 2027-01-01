"""Import known barcodes from the Open Filament Database (MIT).

Filament data from https://openfilamentdatabase.org

Run it in the backend folder:  python3 -m scripts.import_ofd
It can run again at any time. Barcodes you already have stay unchanged.
"""

import json
import re
import tarfile
import tempfile
from urllib import request

from database import create_tables, get_connection
from services.filament_service import normalize_barcode

DOWNLOAD_URL = (
    "https://codeload.github.com/OpenFilamentCollective/"
    "open-filament-database/tar.gz/refs/heads/main"
)

FILE_NAMES = ("brand.json", "filament.json", "variant.json", "sizes.json")
CARBON_PATTERN = re.compile(r"\bcf\b|carbon", re.IGNORECASE)


def read_database(archive_file) -> dict:
    """Read the needed JSON files without unpacking the archive."""

    files = {}

    with tarfile.open(fileobj=archive_file, mode="r|gz") as archive:
        for member in archive:
            # open-filament-database-main/data/brand/material/...
            parts = member.name.split("/")[1:]

            if (
                member.isfile()
                and parts[0] == "data"
                and parts[-1] in FILE_NAMES
            ):
                files[tuple(parts[1:])] = json.load(
                    archive.extractfile(member)
                )

    return files


def get_material(material: str, filament_name: str) -> str:
    """Translate a material to the names used in the dashboard."""

    has_carbon = CARBON_PATTERN.search(filament_name) is not None

    if re.fullmatch(r"PA\d*", material):
        return "PA-CF" if has_carbon else "Nylon"

    if has_carbon and material in ("PLA", "PETG", "ASA", "PET"):
        return f"{material}-CF"

    return material


def get_products(files: dict) -> dict:
    """Return the product details for every usable barcode."""

    products = {}

    for path, sizes in sorted(files.items()):
        if path[-1] != "sizes.json" or len(path) != 5:
            continue

        brand, material, filament, color, _ = path
        filament_name = files[(brand, material, filament, "filament.json")][
            "name"
        ]
        variant = files[(brand, material, filament, color, "variant.json")]
        color_hex = variant.get("color_hex")

        # Multicolour filaments have a list. The card shows the first colour.
        if isinstance(color_hex, list):
            color_hex = color_hex[0] if color_hex else None

        for size in sizes:
            barcode = size.get("gtin") or size.get("ean")

            if size["diameter"] != 1.75 or not str(barcode).strip().isdigit():
                continue

            try:
                code = normalize_barcode(barcode)
            except ValueError:
                continue

            products.setdefault(
                code,
                (
                    files[(brand, "brand.json")]["name"],
                    get_material(material, filament_name),
                    filament_name,
                    variant["name"],
                    color_hex,
                    round(size["filament_weight"]),
                ),
            )

    return products


def save_products(products: dict) -> int:
    """Save all new barcodes and return how many were added."""

    connection = get_connection()
    added = 0

    try:
        with connection:
            known_codes = {
                row["code"]
                for row in connection.execute("SELECT code FROM barcodes")
            }
            product_ids = {
                tuple(row)[1:]: row["id"]
                for row in connection.execute(
                    """
                    SELECT id, brand, material, name,
                           color_name, color_hex, full_weight_g
                    FROM products
                    """
                )
            }

            for code, product in products.items():
                if code in known_codes:
                    continue

                if product not in product_ids:
                    product_ids[product] = connection.execute(
                        """
                        INSERT INTO products (
                            brand, material, name,
                            color_name, color_hex, full_weight_g
                        )
                        VALUES (?, ?, ?, ?, ?, ?)
                        """,
                        product,
                    ).lastrowid

                connection.execute(
                    "INSERT INTO barcodes (code, product_id) VALUES (?, ?)",
                    (code, product_ids[product]),
                )
                added += 1
    finally:
        connection.close()

    return added


def main() -> None:
    create_tables()

    print("Downloading the Open Filament Database...")

    with tempfile.TemporaryFile() as archive_file:
        with request.urlopen(DOWNLOAD_URL, timeout=60) as response:
            while chunk := response.read(1024 * 1024):
                archive_file.write(chunk)

        archive_file.seek(0)

        print("Reading the barcodes...")
        products = get_products(read_database(archive_file))

    added = save_products(products)

    print(f"Found {len(products)} barcodes, added {added} new ones.")


if __name__ == "__main__":
    main()
