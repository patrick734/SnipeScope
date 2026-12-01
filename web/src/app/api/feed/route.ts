import { NextResponse } from "next/server";
import { isAddress, parseUnits, verifyMessage, type Address, type Hex } from "viem";
import { SITE, STAKING } from "@/config/site";
import { ACCESS_TTL_SECONDS, accessMessage } from "@/lib/access";
import { erc20Abi, stakeAbi } from "@/lib/abis";
import { publicClient } from "@/lib/chain";
import { feed, refresh } from "@/lib/indexer.server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Stakers who signed the access message see launches at once; everyone else after the configured delay. */
async function hasAccess(url: URL): Promise<boolean> {
  if (!STAKING) return true;
  const address = url.searchParams.get("address");
  const sig = url.searchParams.get("sig");
  const issued = Number(url.searchParams.get("issued"));
  if (!address || !isAddress(address) || !sig || !issued) return false;
  if (Math.abs(Date.now() / 1000 - issued) > ACCESS_TTL_SECONDS) return false;
  const ok = await verifyMessage({ address, message: accessMessage(address, issued), signature: sig as Hex }).catch(() => false);
  if (!ok) return false;
  const c = publicClient();
  const [staked, decimals] = await Promise.all([
    c.readContract({ address: SITE.addresses.stake as Address, abi: stakeAbi, functionName: "staked", args: [address] }),
    c.readContract({ address: SITE.addresses.token as Address, abi: erc20Abi, functionName: "decimals" }),
  ]);
  return staked >= parseUnits(String(SITE.gate.minStake), decimals);
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const [s, access] = await Promise.all([refresh(), hasAccess(url).catch(() => false)]);
    return NextResponse.json(feed(s, access ? 0 : SITE.gate.delaySeconds), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("feed", e);
    return NextResponse.json({ error: "Couldn't read Elysium right now." }, { status: 502 });
  }
}
