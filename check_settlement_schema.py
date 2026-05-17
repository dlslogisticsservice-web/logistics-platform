import sqlite3
from pathlib import Path

p = Path('prisma/dev.db')
conn = sqlite3.connect(p)
c = conn.cursor()

# Get the actual columns in the DriverSettlement table
print("DRIVER SETTLEMENT TABLE SCHEMA:")
schema = c.execute("PRAGMA table_info(DriverSettlement)").fetchall()
for col in schema:
    print(f"  {col[1]} ({col[2]})")

# Check if table exists and has rows
count = c.execute("SELECT COUNT(*) FROM DriverSettlement").fetchone()[0]
print(f"\nRows in DriverSettlement: {count}")

conn.close()
