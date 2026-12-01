"use client";

import type { Bucket } from "@/lib/types";
import { useAccess } from "./stake";
import { useFeed } from "@/lib/hooks";
import { Section } from "./ui";

function Bars({ title, rows }: { title: string; rows: Bucket[] }) {
  const max = Math.max(1, ...rows.map((r) => (r.launches ? r.sniped / r.launches : 0)));
  return (
    <div>
      <span className="label">{title}</span>
      <div className="mt-3 space-y-2.5">
        {rows.map((r) => {
          const rate = r.launches ? r.sniped / r.launches : 0;
          return (
            <div key={r.label}>
              <div className="flex items-baseline justify-between text-[13px]">
                <span className="text-soft">{r.label}</span>
                <span className="num text-[12px] text-muted">
                  <b className="text-gold">{r.launches ? `${(rate * 100).toFixed(1)}%` : "—"}</b> of {r.launches.toLocaleString("en-US")}
                </span>
              </div>
              <div className="mt-1 h-2 w-full bg-line">
                <div className="h-full bg-gold" style={{ width: `${(rate / max) * 100}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Snipe rates by the creator's first buy and by the creator wallet, from every launch in the window. */
export function Patterns() {
  const { access } = useAccess();
  const { data: f } = useFeed(access);
  return (
    <Section id="patterns" index="03" title="What gets sniped" right={<span className="num text-[11px] text-muted">{f ? `${f.totals.launches.toLocaleString("en-US")} launches` : ""}</span>}>
      {!f ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Bars title="By the creator's first buy" rows={f.buckets.devBuy} />
          <Bars title="By the creator and launcher" rows={f.buckets.creator} />
        </div>
      )}
      <p className="mt-4 text-[12.5px] leading-relaxed text-muted">
        Share of launches in each group that had at least one buy in the first half second, over the launches SnipeScope has seen. It describes what bots did, not what
        they&apos;ll do next.
      </p>
    </Section>
  );
}
