import sqlite3

path = 'prisma/dev.db'
conn = sqlite3.connect(path)
cur = conn.cursor()

print('Drivers:')
for row in cur.execute('SELECT id, name, email, phone, organizationId, tenantId FROM Driver'):
    print(row)

print('\nCustomers with verify/test markers:')
for row in cur.execute("SELECT id, name, phone, city, address FROM Customer WHERE name LIKE '%Verify%' OR name LIKE '%Test%' OR name LIKE '%Browser%' OR address LIKE '%Verify%' OR address LIKE '%Test%' LIMIT 50"):
    print(row)

print('\nOrganization usage by merchants:')
for row in cur.execute('SELECT organizationId, COUNT(*) FROM Merchant GROUP BY organizationId'):
    print(row)

print('\nOrganization usage by warehouses:')
for row in cur.execute('SELECT organizationId, COUNT(*) FROM Warehouse GROUP BY organizationId'):
    print(row)

print('\nOrders with synthetic markers by merchant:')
for row in cur.execute("SELECT merchantId, COUNT(*) FROM [Order] WHERE trackingId LIKE '%VERIFY%' OR customerName LIKE '%Verify%' OR customerName LIKE '%Test%' OR deliveryAddress LIKE '%Verify%' OR deliveryAddress LIKE '%Test%' GROUP BY merchantId"):
    print(row)

conn.close()
