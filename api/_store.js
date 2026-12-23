// Where recipes sent from the game are kept: a private Vercel Blob store on the web, plain files on this computer while testing.
import fs from "node:fs/promises";
import path from "node:path";

const files = (dir) => ({
  async put(p, data) { const f = path.join(dir, p); await fs.mkdir(path.dirname(f), { recursive: true }); await fs.writeFile(f, JSON.stringify(data), { flag: "wx" }).catch((e) => { if (e.code !== "EEXIST") throw e; }); },
  async list(prefix) { const all = await fs.readdir(dir, { recursive: true }).catch(() => []); return all.map((x) => x.replaceAll("\\", "/")).filter((x) => x.endsWith(".json") && x.startsWith(prefix)); },
  async get(p) { return JSON.parse(await fs.readFile(path.join(dir, p), "utf8")); },
  async del(p) { await fs.rm(path.join(dir, p)); },
});

const blob = () => ({
  async put(p, data) { const { put } = await import("@vercel/blob"); await put(p, JSON.stringify(data), { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true }); },
  async list(prefix) { const { list } = await import("@vercel/blob"), out = []; let cursor; do { const r = await list({ prefix, cursor, limit: 1000 }); out.push(...r.blobs.map((b) => b.pathname)); cursor = r.hasMore ? r.cursor : undefined; } while (cursor); return out; },
  async get(p) { const { get } = await import("@vercel/blob"), r = await get(p, { access: "private", useCache: false }); return r?.stream ? JSON.parse(await new Response(r.stream).text()) : null; },
  async del(p) { const { del } = await import("@vercel/blob"); await del(p); },
});

export const store = () => (process.env.DIY_DIR ? files(process.env.DIY_DIR) : process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID ? blob() : null);
