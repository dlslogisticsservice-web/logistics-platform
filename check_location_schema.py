import sqlite3
from pathlib import Path

p = Path('prisma/dev.db')
conn = sqlite3.connect(p)
c = conn.cursor()

# First, get the actual columns in the DriverLocation table
print("DRIVER LOCATION TABLE SCHEMA:")
schema = c.execute("PRAGMA table_info(DriverLocation)").fetchall()
for col in schema:
    print(f"  {col[1]} ({col[2]})")

conn.close()
