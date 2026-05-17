import os
import sqlite3

DB_PATH = os.path.join(os.path.dirname(__file__), '..', 'prisma', 'prisma', 'dev.db')
conn = sqlite3.connect(DB_PATH)
cur = conn.cursor()
for table in ['Order', 'Settlement', 'Branch', 'Customer', 'Merchant', 'Warehouse', 'Driver', 'Tenant', 'Organization']:
    print('TABLE', table)
    try:
        for row in cur.execute(f"PRAGMA table_info('{table}')"):
            print(row)
    except Exception as e:
        print('ERROR', e)
    print()
conn.close()
