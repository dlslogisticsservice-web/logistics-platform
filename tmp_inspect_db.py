import sqlite3
from pathlib import Path
p = Path('prisma/dev.db')
conn = sqlite3.connect(p)
c = conn.cursor()
print('TABLES:')
for row in c.execute("select name from sqlite_master where type='table' order by name"):
    print(row[0])
print('\nSAMPLE ORDERS:')
for row in c.execute("select id, trackingId, status from 'Order' order by id limit 10"):
    print(row)
conn.close()
