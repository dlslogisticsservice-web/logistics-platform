const path = require("path");
const { PrismaClient } = require("./prisma/generated/client");
const { PrismaLibSQL } = require("@prisma/adapter-libsql");
const { createClient } = require("@libsql/client");
const p = new PrismaClient({ adapter: new PrismaLibSQL(createClient({ url: "file:" + path.resolve("./prisma/dev.db") })) });
p.merchant.findMany({ select: { name: true, phone: true } }).then(rows => { rows.forEach(m => console.log(m.name, "|", m.phone)); p.$disconnect(); }).catch(console.error);
