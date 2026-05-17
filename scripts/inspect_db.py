import sqlite3
import os

path = 'prisma/prisma/dev.db'
print('DB exists', os.path.exists(path), path)
conn = sqlite3.connect(path)
cur = conn.cursor()
print('Tables:')
for row in cur.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"):
    print(row[0])
print('\nCounts:')
for t in ['User','Organization','Merchant','Warehouse','Order','Billing','Payment','OrderItem','Route','Zone','Tenant']:
    try:
        cur.execute(f'SELECT count(*) FROM {t}')
        print(t, cur.fetchone()[0])
    except Exception:
        pass
print('\nSamples and schema for relevant tables:')
for tbl in ['Organization','Tenant','Merchant','Warehouse','Customer','Branch','Order','OrderEvent','OrderStatusHistory','OrderTimeline','Driver','Route','RouteStop']:
    try:
        cols = cur.execute(f'PRAGMA table_info({tbl})').fetchall()
        if not cols:
            continue
        print('\nTABLE', tbl)
        print('COLUMNS', [(col[1], col[2]) for col in cols])
        cur.execute(f'SELECT * FROM {tbl} LIMIT 20')
        rows = cur.fetchall()
        for row in rows:
            print(row)
    except Exception as e:
        print('ERROR', tbl, e)

print('\nSuspect strings in text columns:')
keywords = ['qa','test','demo','fake','placeholder','recovery','sample','synthetic','dummy','dev']
tables = ['User','Organization','Merchant','Warehouse','Order','OrderItem','Route']
for kw in keywords:
    print('\n===', kw)
    for tbl in tables:
        try:
            cols = [col[1] for col in cur.execute(f'PRAGMA table_info({tbl})').fetchall() if col[2].upper().startswith('TEXT')]
            if not cols:
                continue
            conditions = ' OR '.join([f"lower({c}) LIKE '%{kw}%'" for c in cols])
            cur.execute(f"SELECT count(*) FROM {tbl} WHERE {conditions}")
            cnt = cur.fetchone()[0]
            if cnt > 0:
                print(' ', tbl, cnt)
        except Exception:
            pass
conn.close()
