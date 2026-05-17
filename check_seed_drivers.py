import sqlite3
from pathlib import Path
p = Path('prisma/dev.db')
conn = sqlite3.connect(p)
c = conn.cursor()
queries = [
    "SELECT COUNT(*) FROM Driver WHERE id IN ('dev-driver-001','dev-driver-002','dev-driver-003')",
    "SELECT COUNT(*) FROM Driver WHERE name IN ('Ahmed Kareem','Omar Youssef','Nour Ibrahim')",
    "SELECT COUNT(*) FROM DriverLocation WHERE driverId IN ('dev-driver-001','dev-driver-002','dev-driver-003')",
    "SELECT COUNT(*) FROM DriverLocation WHERE driverId IN (SELECT id FROM Driver WHERE name IN ('Ahmed Kareem','Omar Youssef','Nour Ibrahim'))",
    "SELECT COUNT(*) FROM 'Order' WHERE driverId IN ('dev-driver-001','dev-driver-002','dev-driver-003')",
    "SELECT COUNT(*) FROM 'Order' WHERE driverId IN (SELECT id FROM Driver WHERE name IN ('Ahmed Kareem','Omar Youssef','Nour Ibrahim'))",
]
for stmt in queries:
    cnt = c.execute(stmt).fetchone()[0]
    print(stmt, '=>', cnt)
conn.close()
