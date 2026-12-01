/**
 * Every setting for the SnipeScope site lives here. The dashboard works from day one (it reads Elysium directly); the
 * staking contract and the $SCOPE token are optional until they exist.
 */

export const SITE = {
  brand: {
    name: "SnipeScope",
    ticker: "SCOPE",
    tagline: "See every Elysium launch as it happens, and which bots bought it in the first half second.",
  },

  addresses: {
    /** Uniswap v4 PoolManager on Elysium: every launch initializes a pool here. */
    poolManager: "0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1" as `0x${string}`,
    /** Montra's launch contract (launches through it are labelled Montra). */
    montraLauncher: "0x38d3ef3a06d18fa3286fb5deafe611be725fcd15" as `0x${string}`,
    /** ScopeStake (contracts/script/Deploy.s.sol). Empty = everyone gets the live feed. */
    stake: "0x26D0595F820778280DaA8ee7d28dDdE71a798Ec1" as `0x${string}` | "",
    /** The $SCOPE token, once launched on Montra. */
    token: "" as `0x${string}` | "",
  },

  scan: {
    /** A buy counts as a snipe if it lands within this many blocks of the launch (Elysium blocks are ~0.1s). */
    snipeBlocks: 5,
    /** How far back the dashboard starts when it first runs, in hours. */
    backfillHours: 6,
    /** Launches kept for the feed and the stats. */
    keepLaunches: 4000,
    /** Days of bot activity kept for the leaderboard. */
    botDays: 7,
    /** Most blocks, and most launches, one indexing step reads (bounds the time a request spends catching up). */
    maxStepBlocks: 40_000,
    maxStepLaunches: 200,
  },

  /** Stakers with at least this many $SCOPE see launches instantly; everyone else after `delaySeconds`. */
  gate: { minStake: 10_000, delaySeconds: 120 },

  links: {
    /** The site's own address: share cards and links on X point here. NEXT_PUBLIC_SITE_URL overrides it. */
    site: process.env.NEXT_PUBLIC_SITE_URL || "https://snipescope.example",
    montraTrade: "https://montramarkets.xyz",
    x: "",
    telegram: "",
  },
} as const;

/** Elysium mainnet (Kinetiq's Hyperliquid L2). */
export const ELYSIUM = {
  id: 99901,
  name: "Elysium",
  rpc: process.env.NEXT_PUBLIC_ELYSIUM_RPC_URL || "https://rpc.elysium.kinetiq.xyz",
  explorer: "https://elysium.kinetiq.xyz/explorer",
  multicall3: "0xcA11bde05977b3631167028862bE2a173976CA11" as `0x${string}`,
} as const;

/** The dashboard is always live; staking switches on when the contract and token are set. */
export const IS_LIVE = true;
export const STAKING = Boolean(SITE.addresses.stake && SITE.addresses.token);
