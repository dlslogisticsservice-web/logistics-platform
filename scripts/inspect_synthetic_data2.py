import os
import sqlite3

DB_PATH = os.path.join(os.path.dirname(__file__), '..', 'prisma', 'prisma', 'dev.db')
print('Using DB_PATH=', DB_PATH)
conn = sqlite3.connect(DB_PATH)
cur = conn.cursor()

patterns = ['%QA%', '%TEST%', '%STABILIZATION%', '%RECOVERY%', '%RECOVERY%', '%Demo%', '%dummy%', '%Sandbox%', '%Operational QA%', '%Recovery Test%', '%Stabilization Warehouse%']

targets = [
    ('Organization', 'organization', ['id', 'name']),
    ('Tenant', 'tenant', ['id', 'companyName']),
    ('Merchant', 'merchant', ['id', 'companyName', 'name', 'email', 'address']),
    ('Warehouse', 'warehouse', ['id', 'name', 'location']),
    ('Order', 'order', ['id', 'orderCode', 'trackingId', 'customerName', 'deliveryAddress', 'notes', 'warehouseId', 'warehouseStatus']),
    ('Customer', 'customer', ['id', 'name', 'phone', 'address']),
    ('Driver', 'driver', ['id', 'name', 'phone', 'status']),
    ('Branch', 'branch', ['id', 'name', 'location']),
    ('Settlement', 'settlement', ['id', 'reference', 'status']),
]

for label, table, cols in targets:
    print(f'--- {label} ---')
    results = []
    for field in cols:
        for pat in patterns:
            try:
                q = f"SELECT {', '.join(cols)} FROM {table} WHERE {field} LIKE ? LIMIT 100"
                for row in cur.execute(q, (pat,)):
                    results.append((field, pat, row))
            except Exception as e:
                results.append(('ERROR', field, str(e)))
    if results:
        for r in results:
            print(r)
    else:
        print('(none)')
    print()

conn.close()
