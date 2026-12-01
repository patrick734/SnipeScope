"use client";

import { useState } from "react";
import { isAddress } from "viem";
import { explorerAddress, explorerTx } from "@/lib/chain";
import { amount, short } from "@/lib/format";
import type { Check as CheckResult } from "@/lib/types";
import { Section, Stat } from "./ui";

/** Paste a token or a wallet: see its launch and snipers, or the wallet's history as a creator. */
export function Check() {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<CheckResult | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const run = async () => {
    setErr(null);
    setRes(null);
    if (!isAddress(q.trim())) return setErr("Paste a token or wallet address (0x…).");
    setBusy(true);
    try {
      const r = await fetch(`/api/check?address=${q.trim()}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Couldn't check that right now.");
      setRes(j);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't check that right now.");
    } finally {
      setBusy(false);
    }
  };

  const l = res?.launch;
  const cr = res?.creator;
  return (
    <Section id="check" index="04" title="Check a token or wallet">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void run()}
          placeholder="0x… token or wallet"
          className="num h-11 flex-1 border border-line bg-panel-2 px-3 text-[14px] outline-none focus:border-gold/60"
        />
        <button onClick={() => void run()} disabled={busy} className="btn btn-gold h-11 sm:w-40">
          {busy ? "Checking…" : "Check"}
        </button>
      </div>
      {err && <p className="num mt-3 text-[12px] text-amber">{err}</p>}
      {res && (
        <div className="mt-4 space-y-3">
          {res.kind === "token" && !l && <p className="text-sm text-muted">That contract isn&apos;t a HYPE-paired launch SnipeScope can find.</p>}
          {l && (
            <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              <Stat label="Token" value={`$${l.symbol}`} sub={l.name || short(l.token)} />
              <Stat label="Launched" value={new Date(l.time * 1000).toISOString().slice(0, 16).replace("T", " ")} sub={l.montra ? "through Montra" : "other launcher"} />
              <Stat label="Creator's first buy" value={l.devBuy > 0 ? `${amount(l.devBuy, 0, 4)} HYPE` : "none"} sub={`creator ${short(l.creator)}`} />
              <Stat label="Bought in 0.5s" accent="gold" value={`${l.snipers.length} wallet${l.snipers.length === 1 ? "" : "s"}`} sub={l.snipers.map((x) => short(x.wallet)).join(" · ") || " "} />
            </div>
          )}
          {cr && (
            <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              <Stat label={res.kind === "token" ? "Creator wallet" : "Wallet"} value={short(cr.address)} sub={`${amount(BigInt(cr.balance))} HYPE now`} />
              <Stat label="Transactions" value={cr.nonce.toLocaleString("en-US")} sub={cr.nonce <= 2 ? "a brand-new wallet" : "sent from this wallet"} />
              <Stat label="Contracts deployed" accent="sea" value={String(cr.contracts)} sub={cr.contractsChecked < cr.nonce ? `in its first ${cr.contractsChecked} transactions` : "directly from this wallet"} />
              <Stat label="Launches seen" value={String(cr.launches)} sub="in SnipeScope's window" />
            </div>
          )}
          {l && (
            <p className="num text-[12px] text-muted">
              <a href={explorerTx(l.tx)} target="_blank" rel="noreferrer" className="text-sea hover:underline">launch tx ↗</a>
              {"  ·  "}
              <a href={explorerAddress(l.token)} target="_blank" rel="noreferrer" className="text-sea hover:underline">token ↗</a>
            </p>
          )}
        </div>
      )}
    </Section>
  );
}
