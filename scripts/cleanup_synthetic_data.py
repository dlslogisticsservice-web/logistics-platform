import sqlite3
from typing import List

DB_PATH = 'prisma/dev.db'
SYNTHETIC_ORG_IDS = [
    'default-org-id',
    'dev-org',
    '00000000-0000-0000-0000-000000000000',
    'dyn-org-001',
    'org-e2e',
]

ORDER_PATTERNS = [
    "%VERIFY%",
    "%Verify%",
    "%Test%",
    "%Browser%",
    "%API%",
]
CUSTOMER_PATTERNS = [
    "%Verify%",
    "%Test%",
    "%Browser%",
    "%API%",
]
WAREHOUSE_PATTERNS = [
    "Stabilization Warehouse",
    "%Recovery%",
]


def fetchall(conn: sqlite3.Connection, query: str, params=()):
    cur = conn.cursor()
    cur.execute(query, params)
    return cur.fetchall()


def delete_many(conn: sqlite3.Connection, query: str, params: tuple):
    cur = conn.cursor()
    cur.execute(query, params)
    return cur.rowcount


def format_placeholders(count: int) -> str:
    return ','.join('?' for _ in range(count)) if count else 'NULL'


def find_synthetic_order_ids(conn: sqlite3.Connection) -> List[str]:
    where_clauses = []
    params: List[str] = []

    for pattern in ORDER_PATTERNS:
        where_clauses.append('trackingId LIKE ?')
        params.append(pattern)
        where_clauses.append('customerName LIKE ?')
        params.append(pattern)
        where_clauses.append('deliveryAddress LIKE ?')
        params.append(pattern)

    query = f"SELECT DISTINCT id FROM [Order] WHERE {' OR '.join(where_clauses)}"
    rows = fetchall(conn, query, params)
    return [row[0] for row in rows]


def find_synthetic_customer_ids(conn: sqlite3.Connection) -> List[str]:
    where_clauses = []
    params: List[str] = []

    for pattern in CUSTOMER_PATTERNS:
        where_clauses.append('name LIKE ?')
        params.append(pattern)
        where_clauses.append('address LIKE ?')
        params.append(pattern)

    query = f"SELECT DISTINCT id FROM Customer WHERE {' OR '.join(where_clauses)}"
    rows = fetchall(conn, query, params)
    return [row[0] for row in rows]


def delete_order_related_data(conn: sqlite3.Connection, order_ids: List[str]) -> None:
    if not order_ids:
        return

    placeholders = format_placeholders(len(order_ids))
    order_params = tuple(order_ids)

    deleted = delete_many(conn, f"DELETE FROM OrderTimeline WHERE orderId IN ({placeholders})", order_params)
    print(f"Deleted {deleted} OrderTimeline rows")
    deleted = delete_many(conn, f"DELETE FROM OrderEvent WHERE orderId IN ({placeholders})", order_params)
    print(f"Deleted {deleted} OrderEvent rows")
    deleted = delete_many(conn, f"DELETE FROM OrderStatusHistory WHERE orderId IN ({placeholders})", order_params)
    print(f"Deleted {deleted} OrderStatusHistory rows")
    deleted = delete_many(conn, f"DELETE FROM [Order] WHERE id IN ({placeholders})", order_params)
    print(f"Deleted {deleted} synthetic Order rows")


def delete_customers(conn: sqlite3.Connection, customer_ids: List[str]) -> None:
    if not customer_ids:
        return

    placeholders = format_placeholders(len(customer_ids))
    deleted = delete_many(conn, f"DELETE FROM Customer WHERE id IN ({placeholders})", tuple(customer_ids))
    print(f"Deleted {deleted} synthetic Customer rows")


def delete_warehouses(conn: sqlite3.Connection) -> None:
    deleted_total = 0
    for pattern in WAREHOUSE_PATTERNS:
        if '%' in pattern:
            deleted = delete_many(conn, "DELETE FROM Warehouse WHERE location LIKE ?", (pattern,))
        else:
            deleted = delete_many(conn, "DELETE FROM Warehouse WHERE name = ?", (pattern,))
        if deleted:
            print(f"Deleted {deleted} Warehouse rows matching '{pattern}'")
            deleted_total += deleted
    if deleted_total == 0:
        print('No synthetic warehouses deleted')


def delete_empty_synthetic_organizations(conn: sqlite3.Connection) -> None:
    placeholders = format_placeholders(len(SYNTHETIC_ORG_IDS))
    if not SYNTHETIC_ORG_IDS:
        return

    delete_many(conn, f"DELETE FROM Merchant WHERE organizationId IN ({placeholders})", tuple(SYNTHETIC_ORG_IDS))
    delete_many(conn, f"DELETE FROM Tenant WHERE organizationId IN ({placeholders})", tuple(SYNTHETIC_ORG_IDS))
    deleted = delete_many(conn, f"DELETE FROM Organization WHERE id IN ({placeholders})", tuple(SYNTHETIC_ORG_IDS))
    print(f"Deleted {deleted} synthetic Organization rows")


def run_cleanup() -> None:
    conn = sqlite3.connect(DB_PATH)
    conn.execute('PRAGMA foreign_keys = OFF')

    synthetic_order_ids = find_synthetic_order_ids(conn)
    print(f'Found {len(synthetic_order_ids)} synthetic orders to remove')
    delete_order_related_data(conn, synthetic_order_ids)

    synthetic_customer_ids = find_synthetic_customer_ids(conn)
    print(f'Found {len(synthetic_customer_ids)} synthetic customers to remove')
    delete_customers(conn, synthetic_customer_ids)

    delete_warehouses(conn)
    delete_empty_synthetic_organizations(conn)

    conn.commit()
    conn.close()
    print('Synthetic cleanup finished')


if __name__ == '__main__':
    run_cleanup()
