import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Where the indexer keeps its state: Upstash Redis when UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set
 * (needed on Vercel, where memory doesn't last between requests), otherwise a JSON file in web/.data (a VPS or local).
 */
const URL_ = process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
const FILE = path.join(process.cwd(), ".data", "scope.json");

export async function load<T>(key: string): Promise<T | null> {
  if (URL_ && TOKEN) {
    const r = await fetch(`${URL_}/get/${key}`, { headers: { authorization: `Bearer ${TOKEN}` }, cache: "no-store" });
    if (!r.ok) return null;
    const j = (await r.json()) as { result: string | null };
    return j.result ? (JSON.parse(j.result) as T) : null;
  }
  try {
    const all = JSON.parse(await readFile(FILE, "utf8")) as Record<string, T>;
    return all[key] ?? null;
  } catch {
    return null;
  }
}

export async function save<T>(key: string, value: T): Promise<void> {
  if (URL_ && TOKEN) {
    await fetch(`${URL_}/set/${key}`, { method: "POST", headers: { authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(value) });
    return;
  }
  let all: Record<string, unknown> = {};
  try {
    all = JSON.parse(await readFile(FILE, "utf8"));
  } catch {
    // first write
  }
  all[key] = value;
  await mkdir(path.dirname(FILE), { recursive: true });
  await writeFile(FILE, JSON.stringify(all));
}
