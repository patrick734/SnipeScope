import { NextResponse } from "next/server";
import { isAddress } from "viem";
import { check } from "@/lib/indexer.server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const cache = new Map<string, { at: number; value: unknown }>();

/** Looks up a token (its launch and who sniped it) or a wallet (as a creator). */
export async function GET(req: Request) {
  const a = new URL(req.url).searchParams.get("address")?.trim();
  if (!a || !isAddress(a)) return NextResponse.json({ error: "That isn't an address." }, { status: 400 });
  const key = a.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 60_000) return NextResponse.json(hit.value);
  try {
    const value = await check(a);
    cache.set(key, { at: Date.now(), value });
    return NextResponse.json(value);
  } catch (e) {
    console.error("check", e);
    return NextResponse.json({ error: "Couldn't read Elysium right now. Try again shortly." }, { status: 502 });
  }
}
