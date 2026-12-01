"use client";

import { SITE } from "@/config/site";
import { explorerAddress } from "@/lib/chain";
import { ago, short } from "@/lib/format";
import { useAccess } from "./stake";
import { useFeed } from "@/lib/hooks";
import { Section } from "./ui";

/** The wallets that buy launches fastest, ranked by how many they hit. */
export function Bots() {
  const { access } = useAccess();
  const { data: f } = useFeed(access);
  const bots = f?.bots ?? [];
  const total = f?.totals.launches ?? 0;
  return (
    <Section id="bots" index="02" title="Bot leaderboard" right={<span className="num text-[11px] text-muted">last {SITE.scan.botDays} days</span>}>
      {bots.length === 0 ? (
        <p className="text-sm text-muted">No repeat snipers in the window yet.</p>
      ) : (
        <div className="overflow-x-auto border border-line">
          <table className="num w-full min-w-[560px] text-[12.5px]">
            <thead className="text-left text-muted">
              <tr className="border-b border-line">
                {["#", "Wallet", "Launches sniped", "Of all launches seen", "Last snipe"].map((h) => (
                  <th key={h} className="px-3 py-2 font-normal">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bots.map((b, i) => (
                <tr key={b.wallet} className="border-b border-line/60 last:border-0">
                  <td className="px-3 py-2 text-dim">{i + 1}</td>
                  <td className="px-3 py-2">
                    <a href={explorerAddress(b.wallet)} target="_blank" rel="noreferrer" className="text-soft hover:text-sea">
                      {short(b.wallet)}
                    </a>
                  </td>
                  <td className="px-3 py-2 text-gold">{b.hits}</td>
                  <td className="px-3 py-2">{total ? `${((b.hits / total) * 100).toFixed(1)}%` : "—"}</td>
                  <td className="px-3 py-2 text-muted">{ago(b.lastTime)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-[12.5px] leading-relaxed text-muted">
        A snipe is a buy by any wallet other than the creator within {SITE.scan.snipeBlocks} blocks of the pool opening. Wallets that do it repeatedly are almost certainly
        automated.
      </p>
    </Section>
  );
}
