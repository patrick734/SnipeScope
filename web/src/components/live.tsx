"use client";

import { Fragment, useState } from "react";
import { SITE, STAKING } from "@/config/site";
import { explorerAddress, explorerTx } from "@/lib/chain";
import { ago, amount, short } from "@/lib/format";
import { useAccess } from "./stake";
import { useFeed, useNow } from "@/lib/hooks";
import { Section, Stat } from "./ui";

/** Headline numbers and the live list of launches, newest first, with who bought in the first half second. */
export function Live() {
  const { access } = useAccess();
  const { data: f, isLoading } = useFeed(access);
  const now = useNow();
  const [open, setOpen] = useState<string | null>(null);
  const [onlySniped, setOnlySniped] = useState(false);
  const rows = (f?.launches ?? []).filter((l) => !onlySniped || l.snipers.length > 0);
  const rate = f && f.totals.launches ? (f.totals.sniped / f.totals.launches) * 100 : null;
  const window = SITE.scan.snipeBlocks;

  return (
    <>
      <div className="py-8 sm:py-12">
        <span className="label !text-sea">Elysium launch scanner</span>
        <h1 className="mt-3 max-w-[900px] text-[32px] font-semibold leading-[1.08] tracking-tight sm:text-[48px]">
          Every Elysium launch, <span className="text-gold">as it happens</span>. And who bought it in the first half second.
        </h1>
        <p className="mt-4 max-w-[700px] text-[15px] leading-relaxed text-soft">
          SnipeScope reads every HYPE-paired token launch on Elysium straight from the chain: who created it, how much they bought first, and every wallet that bought
          within {window} blocks (about half a second). Those are almost always bots.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Stat label="Launches seen" value={f ? f.totals.launches.toLocaleString("en-US") : "—"} sub={f ? `last ${f.totals.hours.toFixed(1)} hours` : "loading"} />
        <Stat label="Sniped" accent="gold" value={rate == null ? "—" : `${rate.toFixed(1)}%`} sub={f ? `${f.totals.sniped.toLocaleString("en-US")} launches had a buy in ${window} blocks` : " "} />
        <Stat label="Active bots" accent="sea" value={f ? String(f.bots.length) : "—"} sub={`wallets with 2+ snipes in ${SITE.scan.botDays} days`} />
        <Stat label="Indexed to block" value={f ? f.cursor.toLocaleString("en-US") : "—"} sub={f ? `updated ${ago(Math.floor(f.updatedAt / 1000))}` : " "} />
      </div>

      <Section
        id="live"
        index="01"
        title="Live launches"
        right={
          <span className="flex items-center gap-3">
            {f && f.delay > 0 && STAKING && <span className="num text-[11px] text-amber">{f.delay / 60} min delay · stake for instant</span>}
            <button onClick={() => setOnlySniped((x) => !x)} className={`chip ${onlySniped ? "border-gold/60 text-gold" : ""}`}>
              Sniped only
            </button>
          </span>
        }
      >
        {isLoading && !f ? (
          <p className="text-sm text-muted">Reading the latest launches from Elysium…</p>
        ) : (
          <div className="overflow-x-auto border border-line">
            <table className="num w-full min-w-[760px] text-[12.5px]">
              <thead className="text-left text-muted">
                <tr className="border-b border-line">
                  {["When", "Token", "Creator", "First buy", "Bought in 0.5s", ""].map((h) => (
                    <th key={h} className="px-3 py-2 font-normal">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 40).map((l) => (
                  <Fragment key={l.token}>
                    <tr className="border-b border-line/60 last:border-0">
                      <td className="px-3 py-2 text-muted">{now - l.time < 60 ? `${Math.max(0, now - l.time)}s ago` : ago(l.time)}</td>
                      <td className="px-3 py-2">
                        <a href={explorerAddress(l.token)} target="_blank" rel="noreferrer" className="text-text hover:text-sea">
                          ${l.symbol}
                        </a>
                        {l.montra && <span className="ml-2 text-[10.5px] text-dim">MONTRA</span>}
                      </td>
                      <td className="px-3 py-2">
                        <a href={explorerAddress(l.creator)} target="_blank" rel="noreferrer" className="text-soft hover:text-sea">
                          {l.creator ? short(l.creator) : "—"}
                        </a>
                        {l.nonce >= 0 && l.nonce <= 2 && <span className="ml-2 text-[10.5px] text-sea">NEW WALLET</span>}
                        {l.nonce > 2 && <span className="ml-2 text-[10.5px] text-dim">{l.nonce} txs</span>}
                      </td>
                      <td className="px-3 py-2">{l.devBuy > 0 ? `${amount(l.devBuy, 0, 4)} HYPE` : <span className="text-dim">none</span>}</td>
                      <td className={`px-3 py-2 ${l.snipers.length ? "text-gold" : "text-dim"}`}>
                        {l.snipers.length ? `${l.snipers.length} wallet${l.snipers.length === 1 ? "" : "s"}` : "none"}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {l.snipers.length > 0 && (
                          <button onClick={() => setOpen(open === l.token ? null : l.token)} className="text-sea hover:underline">
                            {open === l.token ? "hide" : "who"}
                          </button>
                        )}
                        <a href={explorerTx(l.tx)} target="_blank" rel="noreferrer" className="ml-3 text-muted hover:text-sea">
                          tx ↗
                        </a>
                      </td>
                    </tr>
                    {open === l.token && (
                      <tr className="border-b border-line/60 bg-panel-2">
                        <td colSpan={6} className="px-3 py-2.5">
                          <div className="flex flex-wrap gap-x-5 gap-y-1.5">
                            {l.snipers.map((x) => (
                              <a key={x.wallet} href={explorerAddress(x.wallet)} target="_blank" rel="noreferrer" className="text-soft hover:text-sea">
                                {short(x.wallet)} <span className="text-dim">{amount(BigInt(x.amount))}</span>
                              </a>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-3 py-4 text-muted">Nothing here yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </>
  );
}
