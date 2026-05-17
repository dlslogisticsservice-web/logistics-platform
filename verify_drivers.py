import sqlite3
from pathlib import Path
import json

p = Path('prisma/dev.db')
conn = sqlite3.connect(p)
c = conn.cursor()

print("=" * 80)
print("CURRENT DRIVER TABLE CONTENTS")
print("=" * 80)

drivers = c.execute("""
    SELECT id, name, phone, status, driverType, vehicleType, isActive, baseSalary, createdAt, updatedAt
    FROM Driver
    ORDER BY createdAt ASC
""").fetchall()

print(f"\nTotal drivers in DB: {len(drivers)}\n")
for driver in drivers:
    print(f"ID: {driver[0]}")
    print(f"  Name: {driver[1]}")
    print(f"  Phone: {driver[2]}")
    print(f"  Status: {driver[3]}")
    print(f"  Type: {driver[4]}")
    print(f"  Vehicle: {driver[5]}")
    print(f"  Active: {driver[6]}")
    print(f"  Base Salary: {driver[7]}")
    print(f"  Created: {driver[8]}")
    print(f"  Updated: {driver[9]}")
    print()

print("\n" + "=" * 80)
print("DRIVER ASSIGNMENTS TO ORDERS")
print("=" * 80)

assignments = c.execute("""
    SELECT o.id, o.trackingId, o.status, o.driverId, d.name, d.status
    FROM "Order" o
    LEFT JOIN Driver d ON o.driverId = d.id
    WHERE o.driverId IS NOT NULL
    ORDER BY o.createdAt DESC
    LIMIT 20
""").fetchall()

print(f"\nOrders with driver assignments (showing 20 most recent):\n")
for row in assignments:
    print(f"Order: {row[1]}")
    print(f"  OrderID: {row[0]}")
    print(f"  Order Status: {row[2]}")
    print(f"  Driver ID: {row[3]}")
    print(f"  Driver Name: {row[4]}")
    print(f"  Driver Status: {row[5]}")
    print()

print("\n" + "=" * 80)
print("DRIVER LOCATION TRACKING (ACTIVE)")
print("=" * 80)

locations = c.execute("""
    SELECT dl.driverId, dl.lat, dl.lng, dl.createdAt, d.name, d.status
    FROM DriverLocation dl
    LEFT JOIN Driver d ON dl.driverId = d.id
    ORDER BY dl.createdAt DESC
    LIMIT 20
""").fetchall()

print(f"\nRecent driver location updates (last 20):\n")
for row in locations:
    print(f"Driver ID: {row[0]}")
    print(f"  Name: {row[4]}")
    print(f"  Status: {row[5]}")
    print(f"  Location: ({row[1]}, {row[2]})")
    print(f"  Timestamp: {row[3]}")
    print()

print("\n" + "=" * 80)
print("DRIVER SETTLEMENT/FINANCE (IF ANY)")
print("=" * 80)

settlements = c.execute("""
    SELECT ds.driverId, ds.driverEarnings, ds.settledAmount, ds.createdAt, d.name
    FROM DriverSettlement ds
    LEFT JOIN Driver d ON ds.driverId = d.id
    ORDER BY ds.createdAt DESC
    LIMIT 10
""").fetchall()

if settlements:
    print(f"\nDriver settlements (last 10):\n")
    for row in settlements:
        print(f"Driver ID: {row[0]} ({row[4]})")
        print(f"  Earnings: {row[1]}")
        print(f"  Settled Amount: {row[2]}")
        print(f"  Created At: {row[3]}")
        print()
else:
    print("\nNo driver settlements found in database.")

conn.close()
