#!/usr/bin/env node
/**
 * generate-client.js
 * 
 * Generates the Prisma client into prisma/generated/client using the
 * SQLite WASM engine. No native engine binary download from binaries.prisma.sh
 * is needed at runtime.
 *
 * How it works:
 *   1. Starts a local HTTP mirror that serves stub engine files (so the prisma
 *      CLI engine-download step doesn't block on an unavailable CDN).
 *   2. Runs `prisma generate` pointing PRISMA_ENGINES_MIRROR at the local mirror.
 *   3. Replaces the stub engine with the real SQLite WASM engine extracted
 *      from the @prisma/client npm package (always available via npm registry).
 *   4. Patches config.engineWasm in the generated index.js.
 *
 * Usage:
 *   node scripts/generate-client.js          # full regeneration
 *   node scripts/generate-client.js --check  # skip if up-to-date
 *
 * This script is safe to run in environments where binaries.prisma.sh is
 * blocked, as long as registry.npmjs.org is reachable for @prisma/client.
 */

'use strict';
const fs         = require('fs');
const path       = require('path');
const os         = require('os');
const http       = require('http');
const https      = require('https');
const zlib       = require('zlib');
const { execSync } = require('child_process');

const ROOT        = path.join(__dirname, '..');
const GEN_DIR     = path.join(ROOT, 'prisma', 'generated', 'client');
const RUNTIME_DIR = path.join(GEN_DIR, 'runtime');
const INDEX_JS    = path.join(GEN_DIR, 'index.js');
const SCHEMA_FILE = path.join(ROOT, 'prisma', 'schema.prisma');
const STAMP_FILE  = path.join(GEN_DIR, '.schema-hash');

// ── utilities ──────────────────────────────────────────────────────────────
const log  = (m) => process.stdout.write(`[generate-client] ${m}\n`);
const warn = (m) => process.stderr.write(`[generate-client] WARN: ${m}\n`);

function schemaHash() {
  const { createHash } = require('crypto');
  return createHash('sha256').update(fs.readFileSync(SCHEMA_FILE)).digest('hex').slice(0, 16);
}

function isUpToDate() {
  if (!fs.existsSync(INDEX_JS))  return false;
  if (!fs.existsSync(STAMP_FILE)) return false;
  if (fs.readFileSync(STAMP_FILE, 'utf8').trim() !== schemaHash()) return false;
  const src = fs.readFileSync(INDEX_JS, 'utf8');
  return src.includes('getQueryEngineWasmModule');
}

// ── mirror server ──────────────────────────────────────────────────────────
function startMirror() {
  const STUB = zlib.gzipSync(Buffer.alloc(0)); // minimal valid gzip
  const server = http.createServer((req, res) => {
    // Serve empty SHA256 for checksum requests, empty gzip for engine requests
    if (req.url.endsWith('.sha256') || req.url.endsWith('.sha256.gz')) {
      res.writeHead(200, { 'Content-Type': 'text/plain', 'Content-Length': 0 });
      res.end();
    } else {
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': STUB.length });
      res.end(STUB);
    }
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      log(`Mirror server listening on port ${port}`);
      resolve({ server, port });
    });
  });
}

// ── WASM engine installer ──────────────────────────────────────────────────
async function installWasmEngine() {
  // First try: use @prisma/client already in node_modules
  const localWasm = path.join(ROOT, 'node_modules', '@prisma', 'client', 'runtime', 'query_engine_bg.sqlite.wasm');
  const localJs   = path.join(ROOT, 'node_modules', '@prisma', 'client', 'runtime', 'query_engine_bg.sqlite.js');
  
  if (fs.existsSync(localWasm)) {
    log('Installing WASM engine from local @prisma/client...');
    copyWasmFiles(localWasm, localJs);
    return;
  }

  // Second try: download from npm registry
  log('Downloading @prisma/client from npm registry...');
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'prisma-wasm-'));
  const TGZ = path.join(TMP, 'client.tgz');

  await downloadFile('https://registry.npmjs.org/@prisma/client/-/client-5.22.0.tgz', TGZ);

  // Extract WASM files
  try {
    execSync(
      `tar -xzf "${TGZ}" -C "${TMP}" ` +
      `package/runtime/query_engine_bg.sqlite.wasm ` +
      `package/runtime/query_engine_bg.sqlite.js`,
      { stdio: 'pipe' }
    );
  } catch {
    execSync(`tar -xzf "${TGZ}" -C "${TMP}"`, { stdio: 'pipe' });
  }

  const base = path.join(TMP, 'package', 'runtime');
  copyWasmFiles(
    path.join(base, 'query_engine_bg.sqlite.wasm'),
    path.join(base, 'query_engine_bg.sqlite.js')
  );
  fs.rmSync(TMP, { recursive: true, force: true });
}

function copyWasmFiles(wasmSrc, jsSrc) {
  if (!fs.existsSync(wasmSrc)) throw new Error(`WASM not found: ${wasmSrc}`);
  fs.mkdirSync(RUNTIME_DIR, { recursive: true });

  // Place in runtime/ (where index.js expects them)
  fs.copyFileSync(wasmSrc, path.join(RUNTIME_DIR, 'query_engine_bg.sqlite.wasm'));
  fs.copyFileSync(jsSrc,   path.join(RUNTIME_DIR, 'query_engine_bg.sqlite.js'));

  // Also place in root of GEN_DIR (for compatibility with the wasm.js entry point)
  fs.copyFileSync(wasmSrc, path.join(GEN_DIR, 'query_engine_bg.wasm'));
  fs.copyFileSync(jsSrc,   path.join(GEN_DIR, 'query_engine_bg.js'));

  const size = fs.statSync(wasmSrc).size;
  log(`✓ WASM engine installed (${(size / 1024 / 1024).toFixed(1)} MB)`);
}

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    const get  = url.startsWith('https') ? https.get : http.get;
    get(url, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        file.close(() => fs.unlinkSync(dest));
        return downloadFile(res.headers.location, dest).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        file.close(() => fs.unlinkSync(dest));
        return reject(new Error(`HTTP ${res.statusCode}: ${url}`));
      }
      res.pipe(file);
      file.on('finish', () => file.close(resolve));
      file.on('error',  reject);
    }).on('error', reject);
  });
}

// ── postprocess ────────────────────────────────────────────────────────────
function cleanupAndPatch() {
  // Remove fake stub engine files written by prisma generate
  for (const pattern of ['*.so.node', 'stub.node']) {
    const files = fs.readdirSync(GEN_DIR)
      .filter(f => f.endsWith('.so.node') || f === 'stub.node');
    for (const f of files) {
      fs.unlinkSync(path.join(GEN_DIR, f));
      log(`  removed: ${f}`);
    }
  }

  // Patch config.engineWasm in index.js
  if (!fs.existsSync(INDEX_JS)) {
    warn('index.js not found after generate — cannot patch');
    return;
  }

  let src = fs.readFileSync(INDEX_JS, 'utf8');

  if (src.includes('config.engineWasm = undefined')) {
    src = src.replace(
      'config.engineWasm = undefined',
      `config.engineWasm = {
  getRuntime: () => require('./runtime/query_engine_bg.sqlite.js'),
  getQueryEngineWasmModule: async () => {
    const fs   = require('fs');
    const path = require('path');
    const buf  = fs.readFileSync(path.join(__dirname, './runtime/query_engine_bg.sqlite.wasm'));
    return WebAssembly.compile(buf);
  },
}`
    );
    log('✓ config.engineWasm patched');
  } else if (src.includes('getQueryEngineWasmModule')) {
    log('✓ config.engineWasm already correct');
  } else {
    warn('config.engineWasm = undefined not found in index.js');
  }

  fs.writeFileSync(INDEX_JS, src);

  // Write schema hash stamp
  fs.writeFileSync(STAMP_FILE, schemaHash());
  log('✓ Schema hash stamp written');
}

// ── main ───────────────────────────────────────────────────────────────────
async function main() {
  const checkOnly = process.argv.includes('--check');

  if (checkOnly && isUpToDate()) {
    log('Client is up-to-date — skipping.');
    return;
  }

  log('Generating Prisma client (WASM engine, no native binary required)...');
  log(`Schema: ${SCHEMA_FILE}`);
  log(`Output: ${GEN_DIR}`);

  // Step 1: Start local mirror server
  const { server, port } = await startMirror();

  try {
    // Step 2: Run prisma generate
    log('Running prisma generate...');
    execSync(
      'node node_modules/prisma/build/index.js generate',
      {
        cwd: ROOT,
        env: {
          ...process.env,
          PRISMA_ENGINES_MIRROR:              `http://127.0.0.1:${port}`,
          PRISMA_ENGINES_CHECKSUM_IGNORE_MISSING: '1',
        },
        stdio: 'pipe',
      }
    );
    log('✓ prisma generate completed');
  } catch (e) {
    const out = (e.stdout || e.stderr || '').toString().slice(0, 200);
    if (!fs.existsSync(INDEX_JS)) {
      server.close();
      throw new Error(`prisma generate failed and no index.js produced: ${out}`);
    }
    warn(`prisma generate had warnings/errors (client still produced): ${out}`);
  } finally {
    server.close();
  }

  // Step 3: Install real WASM engine
  await installWasmEngine();

  // Step 4: Patch index.js and clean up
  cleanupAndPatch();

  log('');
  log('✅ Prisma client generation complete!');
  log(`   Output: ${GEN_DIR}`);
}

main().catch((e) => {
  process.stderr.write(`[generate-client] ERROR: ${e.message}\n`);
  process.exit(1);
});
