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
            product = connection.execute(
                """
                SELECT id FROM products
                WHERE brand = :brand COLLATE NOCASE
                  AND material = :material COLLATE NOCASE
                  AND name = :name COLLATE NOCASE
                  AND color_name IS :color_name COLLATE NOCASE
                  AND color_hex IS :color_hex COLLATE NOCASE
                  AND full_weight_g = :full_weight_g
                """,
                filament,
            ).fetchone()

            if product:
                product_id = product["id"]
            else:
                product_id = connection.execute(
                    """
                    INSERT INTO products (
                        brand, material, name,
                        color_name, color_hex, full_weight_g
                    )
                    VALUES (
                        :brand, :material, :name,
                        :color_name, :color_hex, :full_weight_g
                    )
                    """,
                    filament,
                ).lastrowid

            spool_ids = []

            for _ in range(filament["quantity"]):
                spool_id = connection.execute(
                    """
                    INSERT INTO spools (
                        product_id, status, remaining_g, location,
                        price, price_max, projects, feed_from,
                        hardened_nozzle, shop_url, note
                    )
                    VALUES (
                        :product_id, :status, :remaining_g, :location,
                        :price, :price_max, :projects, :feed_from,
                        :hardened_nozzle, :shop_url, :note
                    )
                    """,
                    {**filament, "product_id": product_id},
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
