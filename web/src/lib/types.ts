/** One HYPE-paired launch on Elysium, as the indexer saw it. */
export type Launch = {
  token: string;
  symbol: string;
  name: string;
  block: number;
  time: number;
  tx: string;
  creator: string;
  /** The creator wallet's transaction count before the launch (0 = brand-new wallet). */
  nonce: number;
  /** HYPE sent with the launch transaction (the creator's first buy on Montra). */
  devBuy: number;
  montra: boolean;
  /** Wallets (other than the creator) that bought within the snipe window, and how many tokens. */
  snipers: { wallet: string; amount: string }[];
};

export type Bot = { wallet: string; hits: number; lastTime: number };

export type Bucket = { label: string; launches: number; sniped: number };

export type Feed = {
  updatedAt: number;
  /** Last block indexed, and the chain head when it ran. */
  cursor: number;
  head: number;
  /** Seconds of delay applied to this response's newest launches (0 for stakers or when staking is off). */
  delay: number;
  launches: Launch[];
  totals: { launches: number; sniped: number; hours: number };
  bots: Bot[];
  buckets: { devBuy: Bucket[]; creator: Bucket[] };
};

export type Check = {
  kind: "token" | "wallet";
  address: string;
  launch: Launch | null;
  creator: { address: string; nonce: number; contracts: number; contractsChecked: number; balance: string; launches: number } | null;
};
