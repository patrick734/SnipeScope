"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError } from "viem";
import { useAccount, useConnect, useSwitchChain } from "wagmi";
import { ELYSIUM } from "@/config/site";
import type { Feed } from "./types";

/** The launch feed. Pass a signed access message (stakers) to see launches without the delay. */
export function useFeed(access?: { address: string; sig: string; issued: number } | null) {
  const q = access ? `?address=${access.address}&sig=${access.sig}&issued=${access.issued}` : "";
  return useQuery<Feed>({
    queryKey: ["feed", q],
    queryFn: async () => {
      const r = await fetch(`/api/feed${q}`, { cache: "no-store" });
      if (!r.ok) throw new Error("feed");
      return r.json();
    },
    refetchInterval: 15_000,
  });
}

/** A clock that ticks every second, for countdowns. */
export function useNow() {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

/** Connected, and on Elysium: connects or switches (adding the network to the wallet if needed) first. */
export function useReadyWallet() {
  const { address, isConnected, chainId } = useAccount();
  const { connectAsync, connectors } = useConnect();
  const { switchChainAsync } = useSwitchChain();
  const onElysium = chainId === ELYSIUM.id;
  const ensure = async () => {
    if (!isConnected) {
      const c = connectors[0];
      if (!c) throw new Error("No browser wallet found. Install MetaMask, Rabby or OKX Wallet.");
      await connectAsync({ connector: c, chainId: ELYSIUM.id });
    }
    if (chainId !== ELYSIUM.id) await switchChainAsync({ chainId: ELYSIUM.id });
  };
  return { address, isConnected, onElysium, ensure };
}

const FRIENDLY: Record<string, string> = {
  NotEnoughStaked: "You don't have that much staked.",
  StillCoolingDown: "The cooldown hasn't ended yet.",
  TokenNotSet: "Staking opens once $SCOPE launches.",
  ZeroAmount: "Enter an amount.",
};

/** Turns wallet and contract errors into a sentence a holder can act on. */
export function explain(e: unknown): string {
  if (e instanceof BaseError) {
    if (e.walk((x) => x instanceof UserRejectedRequestError)) return "You cancelled it in your wallet.";
    const revert = e.walk((x) => x instanceof ContractFunctionRevertedError) as ContractFunctionRevertedError | null;
    const name = revert?.data?.errorName;
    if (name && FRIENDLY[name]) return FRIENDLY[name];
    if (/insufficient funds/i.test(e.message)) return "Not enough HYPE in your wallet for gas.";
    return e.shortMessage || e.message;
  }
  return e instanceof Error ? e.message : "Something went wrong.";
}
