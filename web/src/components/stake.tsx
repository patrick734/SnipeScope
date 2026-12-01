"use client";

import { useEffect, useState } from "react";
import { maxUint256, parseUnits, type Address } from "viem";
import { usePublicClient, useReadContract, useSignMessage, useWriteContract } from "wagmi";
import { ELYSIUM, SITE, STAKING } from "@/config/site";
import { erc20Abi, stakeAbi } from "@/lib/abis";
import { ACCESS_TTL_SECONDS, accessMessage } from "@/lib/access";
import { explorerTx } from "@/lib/chain";
import { amount } from "@/lib/format";
import { explain, useNow, useReadyWallet } from "@/lib/hooks";
import { Section, Stat } from "./ui";

type Access = { address: string; sig: string; issued: number };
const KEY = "snipescope.access";

function read(): Access | null {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) || "null") as Access | null;
    return a && Date.now() / 1000 - a.issued < ACCESS_TTL_SECONDS ? a : null;
  } catch {
    return null;
  }
}

/** The signed access message for the live feed, kept in this browser only. */
export function useAccess() {
  const [access, setAccess] = useState<Access | null>(null);
  useEffect(() => {
    setAccess(read());
    const on = () => setAccess(read());
    window.addEventListener("snipescope-access", on);
    return () => window.removeEventListener("snipescope-access", on);
  }, []);
  const store = (a: Access | null) => {
    try {
      if (a) localStorage.setItem(KEY, JSON.stringify(a));
      else localStorage.removeItem(KEY);
    } catch {
      // private mode: access lasts for this page only
    }
    setAccess(a);
    window.dispatchEvent(new Event("snipescope-access"));
  };
  return { access, store };
}

/** Stake $SCOPE for the instant feed; unstake with a cooldown. Before $SCOPE exists, everyone gets the instant feed. */
export function StakePanel() {
  const now = useNow();
  const pc = usePublicClient({ chainId: ELYSIUM.id });
  const { address, ensure } = useReadyWallet();
  const { writeContractAsync } = useWriteContract();
  const { signMessageAsync } = useSignMessage();
  const { access, store } = useAccess();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; tx?: string } | null>(null);

  const stake = SITE.addresses.stake as Address;
  const token = SITE.addresses.token as Address;
  const q = { chainId: ELYSIUM.id, query: { enabled: STAKING && !!address, refetchInterval: 20_000 } } as const;
  const staked = useReadContract({ address: stake, abi: stakeAbi, functionName: "staked", args: address ? [address] : undefined, ...q });
  const pending = useReadContract({ address: stake, abi: stakeAbi, functionName: "pending", args: address ? [address] : undefined, ...q });
  const unlockAt = useReadContract({ address: stake, abi: stakeAbi, functionName: "unlockAt", args: address ? [address] : undefined, ...q });
  const bal = useReadContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: address ? [address] : undefined, ...q });
  const cooldown = useReadContract({ address: stake, abi: stakeAbi, functionName: "cooldown", chainId: ELYSIUM.id, query: { enabled: STAKING } });
  const min = parseUnits(String(SITE.gate.minStake), 18);
  const qualifies = (staked.data ?? 0n) >= min;
  const unlocked = Number(unlockAt.data ?? 0n) <= now;

  const run = async (label: string, fn: () => Promise<`0x${string}` | void>, text: string) => {
    setMsg(null);
    try {
      setBusy("Preparing…");
      await ensure();
      setBusy(label);
      const hash = await fn();
      if (hash) {
        setBusy("Confirming…");
        await pc!.waitForTransactionReceipt({ hash });
      }
      setMsg({ text, tx: hash || undefined });
      await Promise.all([staked.refetch(), pending.refetch(), unlockAt.refetch(), bal.refetch()]);
    } catch (e) {
      setMsg({ text: explain(e) });
    } finally {
      setBusy(null);
    }
  };
  let value = 0n;
  try {
    value = input ? parseUnits(input, 18) : 0n;
  } catch {
    value = 0n;
  }

  const doStake = () =>
    run(
      "Confirm in wallet…",
      async () => {
        if (value === 0n) throw new Error("Enter an amount.");
        const allowance = await pc!.readContract({ address: token, abi: erc20Abi, functionName: "allowance", args: [address!, stake] });
        if (allowance < value) {
          const h = await writeContractAsync({ address: token, abi: erc20Abi, functionName: "approve", args: [stake, maxUint256], chainId: ELYSIUM.id });
          await pc!.waitForTransactionReceipt({ hash: h });
        }
        return writeContractAsync({ address: stake, abi: stakeAbi, functionName: "stake", args: [value], chainId: ELYSIUM.id });
      },
      `Staked ${amount(value)} $${SITE.brand.ticker}.`,
    );
  const unstake = () =>
    run("Confirm in wallet…", () => writeContractAsync({ address: stake, abi: stakeAbi, functionName: "requestUnstake", args: [value || (staked.data ?? 0n)], chainId: ELYSIUM.id }), "Unstake requested; withdraw after the cooldown.");
  const withdraw = () => run("Confirm in wallet…", () => writeContractAsync({ address: stake, abi: stakeAbi, functionName: "withdraw", chainId: ELYSIUM.id }), "Withdrawn.");
  const unlock = () =>
    run(
      "Sign in wallet…",
      async () => {
        const issued = Math.floor(Date.now() / 1000);
        const sig = await signMessageAsync({ message: accessMessage(address!, issued) });
        store({ address: address!, sig, issued });
      },
      "Live feed unlocked in this browser.",
    );

  return (
    <Section id="stake" index="05" title={`Stake $${SITE.brand.ticker}`} right={<span className="num text-[11px] text-muted">{STAKING ? `${SITE.gate.minStake.toLocaleString("en-US")} for instant` : "opens at launch"}</span>}>
      {!STAKING ? (
        <p className="text-sm leading-relaxed text-muted">
          Until ${SITE.brand.ticker} launches, everyone sees launches the moment SnipeScope indexes them. After launch, staking at least {SITE.gate.minStake.toLocaleString("en-US")}{" "}
          ${SITE.brand.ticker} keeps the instant feed; without it, the newest launches show after {SITE.gate.delaySeconds / 60} minutes. Staked tokens stay yours and come back
          after a cooldown.
        </p>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
          <div className="grid grid-cols-2 gap-2.5 self-start">
            <Stat label="Staked" accent="gold" value={address ? amount(staked.data ?? 0n) : "—"} sub={qualifies ? "instant feed" : `${SITE.gate.minStake.toLocaleString("en-US")} needed`} />
            <Stat
              label="Unstaking"
              value={address ? amount(pending.data ?? 0n) : "—"}
              sub={(pending.data ?? 0n) > 0n ? (unlocked ? "ready to withdraw" : `unlocks ${new Date(Number(unlockAt.data) * 1000).toISOString().slice(0, 16).replace("T", " ")}`) : " "}
            />
            <div className="col-span-2">
              {access && access.address.toLowerCase() === address?.toLowerCase() ? (
                <p className="num text-[12px] text-sea">Live feed unlocked in this browser.</p>
              ) : (
                <button onClick={() => void unlock()} disabled={!qualifies || !!busy} className="btn btn-sea w-full">
                  Unlock the live feed (free signature)
                </button>
              )}
            </div>
          </div>
          <div className="border border-line bg-panel-2 p-4">
            <label className="block">
              <span className="label">${SITE.brand.ticker} · balance {address ? amount(bal.data ?? 0n) : "—"}</span>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value.replace(/[^0-9.]/g, ""))}
                inputMode="decimal"
                placeholder="0.0"
                className="num mt-1.5 h-12 w-full border border-line bg-panel px-3 text-[18px] outline-none focus:border-gold/60"
              />
            </label>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <button onClick={() => void doStake()} disabled={!!busy} className="btn btn-gold">Stake</button>
              <button onClick={() => void unstake()} disabled={!!busy || (staked.data ?? 0n) === 0n} className="btn">Unstake</button>
              <button onClick={() => void withdraw()} disabled={!!busy || (pending.data ?? 0n) === 0n || !unlocked} className="btn">Withdraw</button>
            </div>
            {busy && <p className="num mt-2 text-[12px] text-muted">{busy}</p>}
            {msg && (
              <p className="num mt-2 text-[12px] text-amber">
                {msg.text}{" "}
                {msg.tx && (
                  <a href={explorerTx(msg.tx)} target="_blank" rel="noreferrer" className="text-sea underline">View tx ↗</a>
                )}
              </p>
            )}
            <p className="mt-3 text-[12px] leading-relaxed text-dim">
              Unstaking starts a {cooldown.data ? `${Number(cooldown.data) / 86400}-day ` : ""}cooldown: your tokens stop counting right away and can be withdrawn when it ends.
            </p>
          </div>
        </div>
      )}
    </Section>
  );
}
