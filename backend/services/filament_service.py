import re
import sqlite3

from fastapi import HTTPException

from database import get_connection

PRODUCT_FIELDS = (
    "brand",
    "material",
    "name",
    "color_name",
    "color_hex",
    "full_weight_g",
)


# At least one letter, for example X002NK02Z1.
LABEL_PATTERN = re.compile(r"(?=.*[A-Za-z])[A-Za-z0-9][A-Za-z0-9._/-]{5,39}")


def normalize_barcode(text: str) -> str:
    """Return a barcode the way it is saved, or raise ValueError.

    Product barcodes have only digits and are saved with 13 digits. Shop
    labels, for example from Amazon, have letters and are saved unchanged.
    """

    code = text.strip()

    if LABEL_PATTERN.fullmatch(code):
        return code

    if not (code.isascii() and code.isdigit() and 8 <= len(code) <= 14):
        raise ValueError("A barcode has 8 to 14 digits")

    # Some databases add a leading zero to reach 14 digits.
    if len(code) == 14 and code.startswith("0"):
        code = code[1:]

    code = code.zfill(13)

    if len(code) != 13:
        raise ValueError("This barcode is for a carton, not for one spool")

    # The last digit is calculated from the others and catches mistakes.
    total = sum(
        int(digit) * (3 if position % 2 else 1)
        for position, digit in enumerate(code[:12])
    )

    if (10 - total % 10) % 10 != int(code[12]):
        raise ValueError("The barcode has a wrong digit")

    return code


def get_or_create_product(
    connection: sqlite3.Connection,
    product: dict,
) -> int:
    """Return the id of a matching product, or save a new one."""

    existing_product = connection.execute(
        """
        SELECT id FROM products
        WHERE brand = :brand COLLATE NOCASE
          AND material = :material COLLATE NOCASE
          AND name = :name COLLATE NOCASE
          AND color_name IS :color_name COLLATE NOCASE
          AND color_hex IS :color_hex COLLATE NOCASE
          AND full_weight_g = :full_weight_g
        """,
        product,
    ).fetchone()

    if existing_product:
        return existing_product["id"]

    return connection.execute(
        """
        INSERT INTO products (
            brand, material, name, color_name, color_hex, full_weight_g
        )
        VALUES (
            :brand, :material, :name, :color_name, :color_hex, :full_weight_g
        )
        """,
        product,
    ).lastrowid


def save_barcode(
    connection: sqlite3.Connection,
    barcode: str,
    product_id: int,
) -> None:
    """Remember which product a barcode belongs to."""

    connection.execute(
        "INSERT OR REPLACE INTO barcodes (code, product_id) VALUES (?, ?)",
        (barcode, product_id),
    )


def get_filaments(
    status: str | None = None,
    material: str | None = None,
) -> list[dict]:
    """Return all spools with their product details, newest first."""

    query = """
        SELECT
            spools.id,
            spools.product_id,
            products.brand,
            products.material,
            products.name,
            products.color_name,
            products.color_hex,
            products.full_weight_g,
            spools.status,
            spools.remaining_g,
            spools.location,
            spools.price,
            spools.price_max,
            spools.projects,
            spools.feed_from,
            spools.hardened_nozzle,
            spools.shop_url,
            spools.note,
            spools.added_at
        FROM spools
        JOIN products ON products.id = spools.product_id
        WHERE (:status IS NULL OR spools.status = :status)
          AND (:material IS NULL OR products.material = :material)
        ORDER BY spools.id DESC
    """

    connection = get_connection()

    try:
        rows = connection.execute(
            query,
            {"status": status, "material": material},
        ).fetchall()
    finally:
        connection.close()

    return [dict(row) for row in rows]


def add_filament(filament: dict) -> list[int]:
    """Save one or more new spools and return their ids."""

    connection = get_connection()

    try:
        with connection:
            product_id = get_or_create_product(connection, filament)

            if filament["barcode"]:
                save_barcode(connection, filament["barcode"], product_id)

            spool_ids = []

            for index in range(filament["quantity"]):
                spool_id = connection.execute(
                    """
                    INSERT INTO spools (
                        product_id, status, remaining_g, location,
                        price, price_max, projects, feed_from,
                        hardened_nozzle, shop_url, note, tag_uid
                    )
                    VALUES (
                        :product_id, :status, :remaining_g, :location,
                        :price, :price_max, :projects, :feed_from,
                        :hardened_nozzle, :shop_url, :note, :tag_uid
                    )
                    """,
                    {
                        **filament,
                        "product_id": product_id,
                        # A tag belongs to one spool only.
                        "tag_uid": filament["tag_uid"] if index == 0 else None,
                    },
                ).lastrowid

                connection.execute(
                    """
                    INSERT INTO events (spool_id, type, new_value)
                    VALUES (?, 'created', ?)
                    """,
                    (spool_id, filament["status"]),
                )
                spool_ids.append(spool_id)
    finally:
        connection.close()

    return spool_ids


def update_filament(spool_id: int, changes: dict) -> None:
    """Save the changed fields of one spool and its product."""

    connection = get_connection()

    try:
        with connection:
            filament = connection.execute(
                """
                SELECT products.*, spools.*
                FROM spools
                JOIN products ON products.id = spools.product_id
                WHERE spools.id = ?
                """,
                (spool_id,),
            ).fetchone()

            if filament is None:
                raise HTTPException(
                    status_code=404,
                    detail="Filament not found",
                )

            for field, new_value in changes.items():
                old_value = filament[field]

                if new_value == old_value:
                    continue

                if field in PRODUCT_FIELDS:
                    table = "products"
                    row_id = filament["product_id"]
                else:
                    table = "spools"
                    row_id = spool_id

                # The field names come from FilamentUpdateRequest,
                # never directly from the user.
                connection.execute(
                    f"UPDATE {table} SET {field} = ? WHERE id = ?",
                    (new_value, row_id),
                )

                connection.execute(
                    """
                    INSERT INTO events (spool_id, type, old_value, new_value)
                    VALUES (?, ?, ?, ?)
                    """,
                    (spool_id, field, old_value, new_value),
                )
    finally:
        connection.close()


def delete_filament(spool_id: int) -> None:
    """Delete one spool and its history, but keep the product."""

    connection = get_connection()

    try:
        with connection:
            connection.execute(
                "DELETE FROM events WHERE spool_id = ?",
                (spool_id,),
            )
            result = connection.execute(
                "DELETE FROM spools WHERE id = ?",
                (spool_id,),
            )

            if result.rowcount == 0:
                raise HTTPException(
                    status_code=404,
                    detail="Filament not found",
                )
    finally:
        connection.close()


def get_product_by_barcode(
    connection: sqlite3.Connection,
    barcode: str,
) -> sqlite3.Row | None:
    """Return the product of a barcode, or None if it is unknown."""

    return connection.execute(
        """
        SELECT products.*
        FROM barcodes
        JOIN products ON products.id = barcodes.product_id
        WHERE barcodes.code = ?
        """,
        (barcode,),
    ).fetchone()


def get_waiting_spools(
    connection: sqlite3.Connection,
    product: dict,
) -> list[dict]:
    """Return wanted and ordered spools that could be this product."""

    # A wanted spool often has no brand or colour yet, so those
    # also count as a possible match.
    rows = connection.execute(
        """
        SELECT
            spools.id,
            spools.status,
            products.brand,
            products.material,
            products.name,
            products.color_name,
            products.color_hex
        FROM spools
        JOIN products ON products.id = spools.product_id
        WHERE spools.status IN ('wanted', 'ordered')
          AND (
            products.id = :id
            OR (
                products.material = :material COLLATE NOCASE
                AND (
                    products.brand = ''
                    OR products.brand = :brand COLLATE NOCASE
                )
                AND (
                    products.color_name IS NULL
                    OR products.color_name = :color_name COLLATE NOCASE
                )
            )
          )
        ORDER BY
            products.id = :id DESC,
            spools.status = 'ordered' DESC,
            spools.id
        LIMIT 5
        """,
        product,
    ).fetchall()

    return [dict(row) for row in rows]


def scan_barcode(barcode: str) -> dict:
    """Look up a barcode and the spools that may have arrived with it."""

    connection = get_connection()

    try:
        product = get_product_by_barcode(connection, barcode)

        if product is None:
            return {"status": "unknown", "barcode": barcode}

        waiting_spools = get_waiting_spools(connection, dict(product))
    finally:
        connection.close()

    return {
        "status": "known",
        "barcode": barcode,
        "product": {field: product[field] for field in PRODUCT_FIELDS},
        "waiting": waiting_spools,
    }


def get_tag_product(connection: sqlite3.Connection, tag: dict) -> dict:
    """Return the product of a Bambu tag, with known details filled in."""

    # The tag has no colour name, so it comes from a known product with the
    # same name. The same colour is preferred.
    known_product = connection.execute(
        """
        SELECT * FROM products
        WHERE brand = :brand COLLATE NOCASE
          AND name = :name COLLATE NOCASE
        ORDER BY
            color_hex IS :color_hex COLLATE NOCASE DESC,
            full_weight_g = :full_weight_g DESC,
            id
        LIMIT 1
        """,
        tag,
    ).fetchone()

    product = {
        "id": None,
        "color_name": None,
        **{field: tag[field] for field in PRODUCT_FIELDS if field in tag},
    }

    if known_product is None:
        return product

    product["material"] = known_product["material"]

    if (known_product["color_hex"] or "").lower() == (
        tag["color_hex"] or ""
    ).lower():
        product["color_name"] = known_product["color_name"]
        product["color_hex"] = known_product["color_hex"]

        if known_product["full_weight_g"] == tag["full_weight_g"]:
            product["id"] = known_product["id"]

    return product


def scan_tag(tag: dict) -> dict:
    """Find the spool of a Bambu tag, or what it could be added as."""

    connection = get_connection()

    try:
        spool = connection.execute(
            "SELECT id FROM spools WHERE tag_uid = ?",
            (tag["tag_uid"],),
        ).fetchone()

        if spool is not None:
            return {"status": "linked", "spool_id": spool["id"]}

        product = get_tag_product(connection, tag)

        # Spools that were added by hand or barcode have no tag yet.
        spools_at_home = connection.execute(
            """
            SELECT
                spools.id,
                spools.status,
                products.brand,
                products.material,
                products.name,
                products.color_name,
                products.color_hex
            FROM spools
            JOIN products ON products.id = spools.product_id
            WHERE spools.status = 'at_home'
              AND spools.tag_uid IS NULL
              AND products.brand = :brand COLLATE NOCASE
              AND products.name = :name COLLATE NOCASE
              AND (
                products.color_name IS :color_name COLLATE NOCASE
                OR products.color_hex IS :color_hex COLLATE NOCASE
              )
            ORDER BY spools.id
            LIMIT 5
            """,
            product,
        ).fetchall()
        waiting_spools = get_waiting_spools(connection, product)
    finally:
        connection.close()

    return {
        "status": "known",
        "tag_uid": tag["tag_uid"],
        "product": {field: product[field] for field in PRODUCT_FIELDS},
        "waiting": [dict(spool) for spool in spools_at_home]
        + waiting_spools,
    }


def move_to_home(
    connection: sqlite3.Connection,
    spool_id: int,
    product_id: int,
    full_weight_g: int,
) -> None:
    """Move a wanted or ordered spool to at home with its real product."""

    spool = connection.execute(
        "SELECT status, product_id FROM spools WHERE id = ?",
        (spool_id,),
    ).fetchone()

    if spool is None:
        raise HTTPException(status_code=404, detail="Filament not found")

    if spool["status"] not in ("wanted", "ordered"):
        raise HTTPException(
            status_code=409,
            detail="This filament has already arrived",
        )

    connection.execute(
        """
        UPDATE spools
        SET status = 'at_home', product_id = ?, remaining_g = ?
        WHERE id = ?
        """,
        (product_id, full_weight_g, spool_id),
    )

    changes = [("status", spool["status"], "at_home")]

    if spool["product_id"] != product_id:
        changes.append(("product_id", spool["product_id"], product_id))

    for event_type, old_value, new_value in changes:
        connection.execute(
            """
            INSERT INTO events (spool_id, type, old_value, new_value)
            VALUES (?, ?, ?, ?)
            """,
            (spool_id, event_type, old_value, new_value),
        )


def mark_as_arrived(spool_id: int, barcode: str) -> None:
    """Move a wanted or ordered spool to at home after a scan."""

    connection = get_connection()

    try:
        with connection:
            product = get_product_by_barcode(connection, barcode)

            if product is None:
                raise HTTPException(
                    status_code=404,
                    detail="Barcode not found",
                )

            move_to_home(
                connection,
                spool_id,
                product["id"],
                product["full_weight_g"],
            )
    finally:
        connection.close()


def link_tag(spool_id: int, tag: dict) -> None:
    """Connect a Bambu tag to a spool that is already in the list."""

    connection = get_connection()

    try:
        with connection:
            spool = connection.execute(
                "SELECT status, tag_uid FROM spools WHERE id = ?",
                (spool_id,),
            ).fetchone()

            if spool is None:
                raise HTTPException(
                    status_code=404,
                    detail="Filament not found",
                )

            if spool["tag_uid"] is not None:
                raise HTTPException(
                    status_code=409,
                    detail="This filament already has a tag",
                )

            # A spool at home keeps its product and its grams left.
            if spool["status"] != "at_home":
                product = get_tag_product(connection, tag)

                move_to_home(
                    connection,
                    spool_id,
                    get_or_create_product(connection, product),
                    product["full_weight_g"],
                )

            connection.execute(
                "UPDATE spools SET tag_uid = ? WHERE id = ?",
                (tag["tag_uid"], spool_id),
            )
    finally:
        connection.close()
