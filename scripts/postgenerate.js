#!/usr/bin/env node
/**
 * scripts/postgenerate.js
 *
 * Run after `prisma generate` to wire up the SQLite WASM query engine.
 *
 * Why this exists:
 *   Prisma's native query engine binary cannot be downloaded in restricted
 *   network environments (e.g. binaries.prisma.sh returns 403). Instead we
 *   use the SQLite WASM engine that ships inside the @prisma/client npm
 *   package — no download needed, no node_modules modification needed.
 *
 *   prisma generate produces `prisma/generated/client/index.js` with:
 *     config.engineWasm = undefined
 *
 *   This script replaces that single line with a correct engineWasm
 *   definition that reads the .wasm file from disk using Node's fs module.
 *
 * The generated client lives in prisma/generated/client/ (project-owned,
 * committed to git). Modifying it here is intentional and safe — it is
 * re-generated and re-patched on every `npm run generate`.
 */

const fs   = require('fs');
const path = require('path');

const GENERATED_DIR  = path.join(__dirname, '..', 'prisma', 'generated', 'client');
const INDEX_FILE     = path.join(GENERATED_DIR, 'index.js');
const RUNTIME_DIR    = path.join(GENERATED_DIR, 'runtime');
const WASM_JS_SRC    = path.join(__dirname, '..', 'node_modules', '@prisma', 'client', 'runtime', 'query_engine_bg.sqlite.js');
const WASM_BIN_SRC   = path.join(__dirname, '..', 'node_modules', '@prisma', 'client', 'runtime', 'query_engine_bg.sqlite.wasm');

// ── 1. Ensure the runtime WASM files exist in the generated client ──────────
// @prisma/client ships query_engine_bg.sqlite.{js,wasm} in its runtime dir.
// Copy them into the generated client so the client is self-contained.
if (!fs.existsSync(WASM_JS_SRC) || !fs.existsSync(WASM_BIN_SRC)) {
  console.error('[postgenerate] SQLite WASM engine not found in @prisma/client/runtime.');
  console.error('  Expected:', WASM_JS_SRC);
  console.error('  Make sure @prisma/client@5.22.0 is installed.');
  process.exit(1);
}

fs.mkdirSync(RUNTIME_DIR, { recursive: true });
fs.copyFileSync(WASM_JS_SRC,  path.join(RUNTIME_DIR, 'query_engine_bg.sqlite.js'));
fs.copyFileSync(WASM_BIN_SRC, path.join(RUNTIME_DIR, 'query_engine_bg.sqlite.wasm'));
console.log('[postgenerate] ✓ Copied WASM engine files to prisma/generated/client/runtime/');

// ── 2. Patch config.engineWasm in the generated index.js ───────────────────
const NEEDLE      = 'config.engineWasm = undefined';
const REPLACEMENT = `config.engineWasm = {
  getRuntime: () => require('./runtime/query_engine_bg.sqlite.js'),
  getQueryEngineWasmModule: async () => {
    // Use config.dirname (not __dirname) so this works correctly when
    // bundled by Next.js/Turbopack, where __dirname resolves to /ROOT.
    const wasmBuffer = require('fs').readFileSync(
      require('path').join(config.dirname, 'runtime', 'query_engine_bg.sqlite.wasm')
    );
    return await WebAssembly.compile(wasmBuffer);
  },
}`;

let src = fs.readFileSync(INDEX_FILE, 'utf8');
if (!src.includes(NEEDLE)) {
  if (src.includes('getQueryEngineWasmModule')) {
    console.log('[postgenerate] ✓ config.engineWasm already patched — skipping.');
    process.exit(0);
  }
  console.error('[postgenerate] FATAL: Expected to find "config.engineWasm = undefined" in generated client.');
  console.error('  Prisma may have changed its generated output format. Please review the script.');
  process.exit(1);
}

src = src.replace(NEEDLE, REPLACEMENT);
fs.writeFileSync(INDEX_FILE, src);
console.log('[postgenerate] ✓ Patched config.engineWasm in prisma/generated/client/index.js');

// ── 3. Remove stub engine artefacts that prisma generate may have left ───────
// When PRISMA_QUERY_ENGINE_LIBRARY points to a stub, prisma copies it into
// the generated dir under the platform-specific name. Remove all .node files
// from the generated client — we use the WASM engine, not native binaries.
const artefacts = fs.readdirSync(GENERATED_DIR).filter(
  f => f.endsWith('.node') || f === 'stub.node'
);
for (const f of artefacts) {
  fs.unlinkSync(path.join(GENERATED_DIR, f));
  console.log(`[postgenerate] ✓ Removed engine artefact: ${f}`);
}

console.log('[postgenerate] Done. Generated client is ready for use with @prisma/adapter-libsql.');
