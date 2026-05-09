/**
 * Prisma client singleton.
 *
 * Imports from the project-owned generated client at prisma/generated/client,
 * which is committed to git and kept up-to-date by running:
 *
 *   npm run generate        (normal environments)
 *   npm run db:generate     (environments where binaries.prisma.sh is blocked)
 *
 * The client uses @prisma/adapter-libsql (pure JavaScript, no native binary)
 * paired with the SQLite WASM query engine that ships inside @prisma/client.
 * This avoids any modification of node_modules and works on all platforms.
 */
import { PrismaClient } from '../../prisma/generated/client';
import { PrismaLibSQL } from '@prisma/adapter-libsql';
import { createClient } from '@libsql/client';
import path from 'path';

declare const globalThis: {
  prismaGlobal: PrismaClient | undefined;
} & typeof global;

function createPrismaClient(): PrismaClient {
  const rawUrl = process.env.DATABASE_URL ?? 'file:./prisma/dev.db';

  // Resolve relative file: URLs to absolute paths so libsql finds the DB
  // regardless of the working directory Next.js uses at runtime.
  let url = rawUrl;
  if (url.startsWith('file:') && !url.startsWith('file:/')) {
    url = 'file:' + path.resolve(process.cwd(), url.slice(5));
  }

  const libsql = createClient({ url });
  const adapter = new PrismaLibSQL(libsql);

  // The `adapter` option requires the driverAdapters previewFeature,
  // which is already set in prisma/schema.prisma. Typed as `any` here
  // because the generated types don't expose adapter as a named option.
  return new PrismaClient({ adapter } as any);
}

export const prisma: PrismaClient =
  globalThis.prismaGlobal ?? createPrismaClient();

export default prisma;

if (process.env.NODE_ENV !== 'production') {
  globalThis.prismaGlobal = prisma;
}
