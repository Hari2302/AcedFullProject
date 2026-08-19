import os

import pyodbc


def get_connection() -> pyodbc.Connection:
    required = ("DB_SERVER", "DB_DATABASE", "DB_USER", "DB_PASSWORD")
    missing = [name for name in required if not os.getenv(name)]
    if missing:
        raise RuntimeError(f"Database configuration is missing: {', '.join(missing)}")

    driver = os.getenv("ODBC_DRIVER", "ODBC Driver 18 for SQL Server")
    connection_string = (
        f"DRIVER={{{driver}}};SERVER={os.environ['DB_SERVER']},1433;"
        f"DATABASE={os.environ['DB_DATABASE']};UID={os.environ['DB_USER']};"
        f"PWD={os.environ['DB_PASSWORD']};TrustServerCertificate=yes;Encrypt=no;"
    )
    return pyodbc.connect(connection_string, timeout=10)