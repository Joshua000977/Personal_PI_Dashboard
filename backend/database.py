import sqlite3
from pathlib import Path


DATABASE_FILE = Path(__file__).resolve().parent / "filaments.db"


def get_connection() -> sqlite3.Connection:
    """Open the filament database."""

    connection = sqlite3.connect(DATABASE_FILE)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")

    return connection


def create_tables() -> None:
    """Create all tables that do not exist yet."""

    connection = get_connection()

    connection.executescript(
        """
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY,
            brand TEXT NOT NULL,
            material TEXT NOT NULL,
            name TEXT NOT NULL,
            color_name TEXT,
            color_hex TEXT,
            full_weight_g INTEGER NOT NULL DEFAULT 1000
        );

        CREATE TABLE IF NOT EXISTS barcodes (
            code TEXT PRIMARY KEY,
            product_id INTEGER NOT NULL REFERENCES products(id)
        );

        CREATE TABLE IF NOT EXISTS spools (
            id INTEGER PRIMARY KEY,
            product_id INTEGER NOT NULL REFERENCES products(id),
            status TEXT NOT NULL CHECK (
                status IN ('maybe', 'wanted', 'ordered', 'at_home', 'empty')
            ),
            remaining_g INTEGER,
            location TEXT,
            price REAL,
            note TEXT,
            added_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS events (
            id INTEGER PRIMARY KEY,
            spool_id INTEGER NOT NULL REFERENCES spools(id),
            time TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            type TEXT NOT NULL,
            old_value TEXT,
            new_value TEXT
        );
        """
    )

    connection.close()


if __name__ == "__main__":
    create_tables()

    connection = get_connection()
    tables = connection.execute(
        "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name"
    ).fetchall()
    connection.close()

    print([table["name"] for table in tables])