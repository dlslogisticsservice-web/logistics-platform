import os
import sqlite3

DB_PATH = os.path.join(os.path.dirname(__file__), '..', 'prisma', 'prisma', 'dev.db')
conn = sqlite3.connect(DB_PATH)
cur = conn.cursor()

patterns = ['%QA%', '%TEST%', '%STABILIZATION%', '%RECOVERY%', '%October%', '%Operational%', '%Recovery%', '%Stabilization%', '%Default E-Commerce%', '%Stabilization Warehouse%', '%Recovery Test%']

tables = ['Organization', 'Tenant', 'Merchant', 'Warehouse', 'Order', 'Customer', 'Driver', 'Branch', 'Settlement']

for table in tables:
    print('=== TABLE', table, '===')
    col_info = list(cur.execute(f"PRAGMA table_info(\"{table}\")"))
    text_cols = [row[1] for row in col_info if 'TEXT' in row[2].upper() or 'CHAR' in row[2].upper()]
    if not text_cols:
        print('NO TEXT columns')
        continue
    found = False
    for col in text_cols:
        for pat in patterns:
            q = f"SELECT rowid, {', '.join([f'\"{c}\"' for c in text_cols])} FROM \"{table}\" WHERE \"{col}\" LIKE ? LIMIT 20"
            try:
                for row in cur.execute(q, (pat,)):
                    print('MATCH', col, pat, row)
                    found = True
            except Exception as e:
                print('ERROR', table, col, e)
    if not found:
        print('(none)')
    print()

conn.close()
