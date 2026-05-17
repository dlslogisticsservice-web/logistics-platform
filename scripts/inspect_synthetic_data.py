import sqlite3
import os

DB_PATH = os.path.join(os.path.dirname(__file__), '..', 'prisma', 'prisma', 'dev.db')
print('Using DB_PATH=', DB_PATH)
conn = sqlite3.connect(DB_PATH)
cur = conn.cursor()

print('DB_PATH=', DB_PATH)

queries = [
    ('organization', "SELECT id, name FROM organization WHERE name LIKE '%QA%' OR name LIKE '%TEST%' OR name LIKE '%STABILIZATION%' OR name LIKE '%RECOVERY%' OR name LIKE '%dummy%' OR name LIKE '%Demo%' OR name LIKE '%Sandbox%' OR name LIKE '%Default%';"),
    ('tenant', "SELECT id, companyName, brandColor FROM tenant WHERE companyName LIKE '%QA%' OR companyName LIKE '%TEST%' OR companyName LIKE '%STABILIZATION%' OR companyName LIKE '%RECOVERY%' OR companyName LIKE '%Demo%' OR companyName LIKE '%Default%';"),
    ('merchant', "SELECT id, companyName, name, email, address FROM merchant WHERE companyName LIKE '%QA%' OR companyName LIKE '%TEST%' OR companyName LIKE '%STABILIZATION%' OR companyName LIKE '%RECOVERY%' OR companyName LIKE '%Demo%' OR companyName LIKE '%Default%' OR name LIKE '%QA%' OR name LIKE '%TEST%' OR name LIKE '%STABILIZATION%' OR name LIKE '%RECOVERY%' OR email LIKE '%demo%' OR address LIKE '%Default%';"),
    ('warehouse', "SELECT id, name, location, branchId, organizationId FROM warehouse WHERE name LIKE '%QA%' OR name LIKE '%TEST%' OR name LIKE '%STABILIZATION%' OR name LIKE '%RECOVERY%' OR location LIKE '%QA%' OR location LIKE '%TEST%' OR location LIKE '%STABILIZATION%' OR location LIKE '%RECOVERY%' OR name LIKE '%October%' OR location LIKE '%October%' OR name LIKE '%Stabilization%' OR location LIKE '%Stabilization%';"),
    ('order', "SELECT id, orderCode, trackingId, customerName, deliveryAddress, notes, warehouseId, warehouseStatus FROM 'Order' WHERE orderCode LIKE '%QA%' OR trackingId LIKE '%QA%' OR customerName LIKE '%QA%' OR deliveryAddress LIKE '%QA%' OR notes LIKE '%QA%' OR notes LIKE '%TEST%' OR notes LIKE '%RECOVERY%' OR notes LIKE '%STABILIZATION%' OR customerName LIKE '%Test%' OR deliveryAddress LIKE '%October%';"),
    ('customer', "SELECT id, name, phone, address FROM customer WHERE name LIKE '%QA%' OR name LIKE '%TEST%' OR name LIKE '%STABILIZATION%' OR name LIKE '%RECOVERY%' OR name LIKE '%Test%' OR address LIKE '%October%' OR address LIKE '%Default%';"),
    ('driver', "SELECT id, name, phone, status FROM driver WHERE name LIKE '%QA%' OR name LIKE '%TEST%' OR name LIKE '%STABILIZATION%' OR name LIKE '%RECOVERY%' OR name LIKE '%Test%';"),
]

for label, query in queries:
    print(f'--- {label.upper()} ---')
    try:
        for row in cur.execute(query):
            print(row)
    except Exception as e:
        print('ERROR', e)

conn.close()
