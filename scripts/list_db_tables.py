import os
import sqlite3

paths = [
    os.path.join(os.getcwd(), 'dev.db'),
    os.path.join(os.getcwd(), 'prisma', 'prisma', 'dev.db'),
]
for path in paths:
    print('PATH:', path, 'EXISTS:', os.path.exists(path))
    if os.path.exists(path):
        conn = sqlite3.connect(path)
        cur = conn.cursor()
        tables = [row[0] for row in cur.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;")]
        print('TABLES:', tables)
        conn.close()
    print('---')
