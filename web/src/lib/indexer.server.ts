import "server-only";
import { getAddress, getContractAddress, parseAbi, parseAbiItem, type Address, type Hash, type Log } from "viem";
import { SITE } from "@/config/site";
import { publicClient } from "./chain";
import { logsInChunks } from "./logs";
import { load, save } from "./store.server";
import type { Bot, Bucket, Check, Feed, Launch } from "./types";

const initialize = parseAbiItem(
  "event Initialize(bytes32 indexed id, address indexed currency0, address indexed currency1, uint24 fee, int24 tickSpacing, address hooks, uint160 sqrtPriceX96, int24 tick)",
);
const transfer = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");
const meta = parseAbi(["function symbol() view returns (string)", "function name() view returns (string)"]);
const ZERO = "0x0000000000000000000000000000000000000000" as Address;
const PM = SITE.addresses.poolManager;
const KEY = "snipescope:v1";

type State = {
  cursor: number;
  head: number;
  updatedAt: number;
  launches: Launch[];
  /** Snipes per wallet per day (unix day number). */
  bots: Record<string, { d: Record<string, number>; last: number }>;
};

let mem: State | null = null;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Retries a read with a growing pause: the public RPC rate-limits bursts (a private RPC in ELYSIUM_RPC_URL avoids it). */
async function retry<T>(fn: () => Promise<T>, tries = 5): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i + 1 >= tries) throw e;
      await sleep(700 * 2 ** i);
    }
  }
}

/** Runs `fn` over `items` with at most `n` in flight, keeping the RPC load steady. */
async function limited<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}
let running: Promise<State> | null = null;

async function state(): Promise<State | null> {
  if (mem) return mem;
  mem = await load<State>(KEY);
  return mem;
}

/**
 * Brings the index up to date by at most one step (`scan.maxStepBlocks`), at most every 15 seconds, one step at a time.
 * Every read of the feed calls it, so the dashboard keeps itself current without a separate worker.
 */
export async function refresh(): Promise<State> {
  const s = await state();
  if (s && Date.now() - s.updatedAt < 15_000) return s;
  running ??= step(s).finally(() => (running = null));
  return running;
}

async function step(prev: State | null): Promise<State> {
  const c = publicClient();
  const head = Number(await c.getBlockNumber());
  const safe = head - SITE.scan.snipeBlocks - 5; // only launches whose snipe window has closed
  let s: State = prev ?? { cursor: 0, head, updatedAt: 0, launches: [], bots: {} };
  if (!prev) {
    const probe = await c.getBlock({ blockNumber: BigInt(head - 20_000) });
    const top = await c.getBlock({ blockNumber: BigInt(head) });
    const spb = Number(top.timestamp - probe.timestamp) / 20_000;
    s.cursor = head - Math.round((SITE.scan.backfillHours * 3600) / Math.max(spb, 0.01));
  }
  const from = s.cursor + 1;
  const to = Math.min(safe, s.cursor + SITE.scan.maxStepBlocks);
  if (to >= from) {
    let logs = await logsInChunks(BigInt(from), BigInt(to), (a, b) =>
      retry(() => c.getLogs({ address: PM, event: initialize, args: { currency0: ZERO }, fromBlock: a, toBlock: b })),
    );
    // At most `maxStepLaunches` per step (whole blocks only), so a busy hour can't run one request past its time.
    let end = to;
    if (logs.length > SITE.scan.maxStepLaunches) {
      end = Number(logs[SITE.scan.maxStepLaunches - 1].blockNumber);
      logs = logs.filter((l) => Number(l.blockNumber) <= end);
    }
    const fresh = await buildLaunches(logs);
    s = merge(s, fresh);
    s.cursor = end;
  }
  s.head = head;
  s.updatedAt = Date.now();
  mem = s;
  await save(KEY, s).catch(() => {});
  return s;
}

/** Launch details for Initialize logs: the launch transaction, the token's name, and who bought in the snipe window. */
async function buildLaunches(logs: Log<bigint, number, false, typeof initialize>[]): Promise<Launch[]> {
  if (!logs.length) return [];
  const c = publicClient();
  // Block times: interpolated between the first and last block (Elysium blocks are evenly spaced).
  const first = Number(logs[0].blockNumber);
  const last = Number(logs[logs.length - 1].blockNumber);
  const [b0, b1] = await Promise.all([retry(() => c.getBlock({ blockNumber: BigInt(first) })), retry(() => c.getBlock({ blockNumber: BigInt(last) }))]);
  const spb = last > first ? Number(b1.timestamp - b0.timestamp) / (last - first) : 0.1;
  const timeOf = (n: number) => Math.round(Number(b0.timestamp) + (n - first) * spb);

  const out: Launch[] = [];
  for (let i = 0; i < logs.length; i += 40) {
    const chunk = logs.slice(i, i + 40);
    const txs = await limited(chunk, 6, (l) => retry(() => c.getTransaction({ hash: l.transactionHash as Hash })).catch(() => null));
    const names = await retry(() => c.multicall({
      allowFailure: true,
      contracts: chunk.flatMap((l) => [
        { address: l.args.currency1!, abi: meta, functionName: "symbol" as const },
        { address: l.args.currency1!, abi: meta, functionName: "name" as const },
      ]),
    }));
    // A failed read throws: better to retry the whole step than to record a launch as unsniped.
    const buys = await limited(chunk, 6, (l) =>
      retry(() => c.getLogs({ address: l.args.currency1!, event: transfer, args: { from: PM }, fromBlock: l.blockNumber!, toBlock: l.blockNumber! + BigInt(SITE.scan.snipeBlocks) })),
    );
    chunk.forEach((l, j) => {
      const tx = txs[j];
      const token = getAddress(l.args.currency1!);
      const creator = tx ? tx.from.toLowerCase() : "";
      const skip = new Set([creator, PM.toLowerCase(), SITE.addresses.montraLauncher.toLowerCase(), ZERO, token.toLowerCase()]);
      const by = new Map<string, bigint>();
      for (const b of buys[j]) {
        const w = (b.args.to as string).toLowerCase();
        if (skip.has(w)) continue;
        by.set(w, (by.get(w) ?? 0n) + (b.args.value ?? 0n));
      }
      const sym = names[j * 2];
      const nm = names[j * 2 + 1];
      out.push({
        token,
        symbol: sym.status === "success" ? String(sym.result).slice(0, 24) : "?",
        name: nm.status === "success" ? String(nm.result).slice(0, 48) : "",
        block: Number(l.blockNumber),
        time: timeOf(Number(l.blockNumber)),
        tx: l.transactionHash!,
        creator,
        nonce: tx ? tx.nonce : -1,
        devBuy: tx ? Number(tx.value) / 1e18 : 0,
        montra: tx?.to?.toLowerCase() === SITE.addresses.montraLauncher.toLowerCase(),
        snipers: [...by.entries()].map(([wallet, amount]) => ({ wallet, amount: amount.toString() })),
      });
    });
  }
  return out;
}

function merge(s: State, fresh: Launch[]): State {
  const seen = new Set(s.launches.map((l) => l.token));
  const add = fresh.filter((l) => !seen.has(l.token)).sort((a, b) => b.block - a.block);
  const launches = [...add, ...s.launches].slice(0, SITE.scan.keepLaunches);
  const bots = { ...s.bots };
  for (const l of add) {
    const day = String(Math.floor(l.time / 86400));
    for (const { wallet } of l.snipers) {
      const b = (bots[wallet] ??= { d: {}, last: 0 });
      b.d[day] = (b.d[day] ?? 0) + 1;
      b.last = Math.max(b.last, l.time);
    }
  }
  // Forget days older than the leaderboard window.
  const oldest = Math.floor(Date.now() / 1000 / 86400) - SITE.scan.botDays;
  for (const [w, b] of Object.entries(bots)) {
    for (const d of Object.keys(b.d)) if (Number(d) < oldest) delete b.d[d];
    if (!Object.keys(b.d).length) delete bots[w];
  }
  return { ...s, launches, bots };
}

/** What the dashboard shows. Without access, the newest `delay` seconds of launches are held back. */
export function feed(s: State, delay: number): Feed {
  const cutoff = Math.floor(Date.now() / 1000) - delay;
  const visible = delay ? s.launches.filter((l) => l.time <= cutoff) : s.launches;
  const all = s.launches;
  const sniped = all.filter((l) => l.snipers.length > 0).length;
  const hours = all.length > 1 ? (all[0].time - all[all.length - 1].time) / 3600 : 0;
  const bots: Bot[] = Object.entries(s.bots)
    .map(([wallet, b]) => ({ wallet, hits: Object.values(b.d).reduce((x, y) => x + y, 0), lastTime: b.last }))
    .filter((b) => b.hits >= 2)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 25);
  const bucket = (label: string, f: (l: Launch) => boolean): Bucket => {
    const xs = all.filter(f);
    return { label, launches: xs.length, sniped: xs.filter((l) => l.snipers.length > 0).length };
  };
  return {
    updatedAt: s.updatedAt,
    cursor: s.cursor,
    head: s.head,
    delay,
    launches: visible.slice(0, 150),
    totals: { launches: all.length, sniped, hours },
    bots,
    buckets: {
      devBuy: [
        bucket("No first buy", (l) => l.devBuy === 0),
        bucket("Under 0.5 HYPE", (l) => l.devBuy > 0 && l.devBuy < 0.5),
        bucket("0.5–3 HYPE", (l) => l.devBuy >= 0.5 && l.devBuy < 3),
        bucket("3 HYPE or more", (l) => l.devBuy >= 3),
      ],
      creator: [
        bucket("Brand-new wallet (≤2 txs)", (l) => l.nonce >= 0 && l.nonce <= 2),
        bucket("Wallet with history", (l) => l.nonce > 2),
        bucket("Through Montra", (l) => l.montra),
        bucket("Other launchers", (l) => !l.montra),
      ],
    },
  };
}

/** Looks up a token (its launch and snipers) or a wallet (as a creator: history, contracts deployed, launches). */
export async function check(address: Address): Promise<Check> {
  const c = publicClient();
  const s = await refresh();
  const code = await c.getCode({ address });
  if (code && code !== "0x") {
    let launch = s.launches.find((l) => l.token.toLowerCase() === address.toLowerCase()) ?? null;
    if (!launch) {
      const head = Number(await c.getBlockNumber());
      for (let to = head; to > 0 && !launch; to -= 2_000_000) {
        const from = Math.max(0, to - 2_000_000 + 1);
        const logs = await logsInChunks(BigInt(from), BigInt(to), (a, b) =>
          c.getLogs({ address: PM, event: initialize, args: { currency0: ZERO, currency1: address }, fromBlock: a, toBlock: b }),
        );
        if (logs.length) launch = (await buildLaunches([logs[0]]))[0];
      }
    }
    return { kind: "token", address: getAddress(address), launch, creator: launch?.creator ? await creatorProfile(launch.creator as Address, s) : null };
  }
  return { kind: "wallet", address: getAddress(address), launch: null, creator: await creatorProfile(address, s) };
}

async function creatorProfile(wallet: Address, s: State): Promise<Check["creator"]> {
  const c = publicClient();
  const [nonce, balance] = await Promise.all([c.getTransactionCount({ address: wallet }), c.getBalance({ address: wallet })]);
  // Contracts this wallet deployed directly: the CREATE address of each of its nonces that holds code.
  const n = Math.min(nonce, 150);
  const codes = await limited(Array.from({ length: n }, (_, i) => i), 6, (i) => retry(() => c.getCode({ address: getContractAddress({ from: wallet, nonce: BigInt(i) }) })).catch(() => undefined));
  return {
    address: getAddress(wallet),
    nonce,
    contracts: codes.filter((x) => x && x !== "0x").length,
    contractsChecked: n,
    balance: balance.toString(),
    launches: s.launches.filter((l) => l.creator === wallet.toLowerCase()).length,
  };
}
