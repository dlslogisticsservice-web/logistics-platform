import sqlite3
import os

path = 'prisma/dev.db'
print('DB exists', os.path.exists(path), path)
conn = sqlite3.connect(path)
cur = conn.cursor()
print('Tables:')
for row in cur.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"):
    print(row[0])
print('\nCounts:')
for t in ['User','Organization','Merchant','Warehouse','[Order]','Customer','Driver','Branch','Tenant']:
    try:
        cur.execute(f'SELECT count(*) FROM {t}')
        print(t, cur.fetchone()[0])
    except Exception as e:
        print(t, 'ERROR', e)

patterns = ['%Verify%','%Test%','%API%','%Browser%','%default%','%Default%','%E2E%','%Recovery%','%Stabilization%','%dev%','%Dev%']
print('\nPatterns search in Orders:')
for p in patterns:
    cur.execute("SELECT count(*) FROM [Order] WHERE trackingId LIKE ? OR customerName LIKE ? OR deliveryAddress LIKE ? OR governorate LIKE ?", (p, p, p, p))
    print(p, cur.fetchone()[0])

print('\nPatterns search in Merchants:')
for p in patterns:
    cur.execute("SELECT count(*) FROM Merchant WHERE companyName LIKE ? OR name LIKE ? OR contactName LIKE ? OR email LIKE ? OR address LIKE ?", (p, p, p, p, p))
    print(p, cur.fetchone()[0])

print('\nPatterns search in Warehouses:')
for p in patterns:
    cur.execute("SELECT count(*) FROM Warehouse WHERE name LIKE ? OR location LIKE ?", (p, p))
    print(p, cur.fetchone()[0])

print('\nPatterns search in Organizations:')
for p in patterns:
    cur.execute("SELECT count(*) FROM Organization WHERE name LIKE ? OR currency LIKE ? OR country LIKE ?", (p, p, p))
    print(p, cur.fetchone()[0])

print('\nTenant columns:')
for row in cur.execute("PRAGMA table_info('Tenant')"):
    print(row)
print('\nTenant rows:')
for row in cur.execute('SELECT * FROM Tenant LIMIT 50'):
    print(row)

print('\nOrganization rows:')
for row in cur.execute('SELECT id,name,country,currency,status FROM Organization'):
    print(row)

print('\nMerchant counts:')
for row in cur.execute('SELECT Merchant.id,Merchant.companyName,Merchant.name,COUNT([Order].id) FROM Merchant LEFT JOIN [Order] ON Merchant.id=[Order].merchantId GROUP BY Merchant.id ORDER BY COUNT([Order].id) DESC'):
    print(row)

print('\nWarehouse counts:')
for row in cur.execute('SELECT Warehouse.id,Warehouse.name,COUNT([Order].id) FROM Warehouse LEFT JOIN [Order] ON Warehouse.id=[Order].warehouseId GROUP BY Warehouse.id ORDER BY COUNT([Order].id) DESC'):
    print(row)

print('\nOrganization asset counts:')
for row in cur.execute('SELECT Organization.id,Organization.name,COUNT(DISTINCT Merchant.id),COUNT(DISTINCT Warehouse.id),COUNT(DISTINCT [Order].id) FROM Organization LEFT JOIN Merchant ON Organization.id=Merchant.organizationId LEFT JOIN Warehouse ON Organization.id=Warehouse.organizationId LEFT JOIN [Order] ON Organization.id=[Order].organizationId GROUP BY Organization.id'):
    print(row)

print('\nRecent suspicious Orders:')
for row in cur.execute("SELECT id,trackingId,status,customerName,deliveryAddress,governorate,merchantId,driverId,warehouseId,customerId FROM [Order] WHERE trackingId LIKE '%VERIFY%' OR customerName LIKE '%Verify%' OR customerName LIKE '%Test%' OR customerName LIKE '%Browser%' OR deliveryAddress LIKE '%Verify%' OR deliveryAddress LIKE '%Test%' LIMIT 100"):
    print(row)

print('\nSynthetic Order IDs:')
synthetic_ids=[row[0] for row in cur.execute("SELECT id FROM [Order] WHERE trackingId LIKE '%VERIFY%' OR customerName LIKE '%Verify%' OR customerName LIKE '%Test%' OR customerName LIKE '%Browser%' OR deliveryAddress LIKE '%Verify%' OR deliveryAddress LIKE '%Test%'")]
print(synthetic_ids)
print('Count', len(synthetic_ids))

print('\nRelated OrderEvent counts:')
for row in cur.execute('SELECT orderId, COUNT(*) FROM OrderEvent WHERE orderId IN ({}) GROUP BY orderId'.format(','.join('?' for _ in synthetic_ids)), synthetic_ids):
    print(row)

print('\nRelated OrderStatusHistory counts:')
for row in cur.execute('SELECT orderId, COUNT(*) FROM OrderStatusHistory WHERE orderId IN ({}) GROUP BY orderId'.format(','.join('?' for _ in synthetic_ids)), synthetic_ids):
    print(row)

print('\nRelated OrderTimeline counts:')
for row in cur.execute('SELECT orderId, COUNT(*) FROM OrderTimeline WHERE orderId IN ({}) GROUP BY orderId'.format(','.join('?' for _ in synthetic_ids)), synthetic_ids):
    print(row)

print('\nSynthetic Customer rows:')
for row in cur.execute("SELECT id,name,phone,address FROM Customer WHERE name LIKE '%Verify%' OR name LIKE '%Test%' OR name LIKE '%Browser%' LIMIT 100"):
    print(row)
conn.close()
