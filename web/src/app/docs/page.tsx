import type { Metadata } from "next";
import { Bullets, DocLayout, type DocSection } from "@/components/doc-layout";
import { ELYSIUM, SITE } from "@/config/site";

export const metadata: Metadata = { title: `Docs · ${SITE.brand.name}` };

export default function Docs() {
  const t = SITE.brand.ticker;
  const w = SITE.scan.snipeBlocks;
  const sections: DocSection[] = [
    {
      id: "what",
      title: "What SnipeScope shows",
      body: (
        <>
          <p>
            Every token launch on Elysium (chain {ELYSIUM.id}) opens a Uniswap v4 pool. SnipeScope watches the PoolManager for new pools paired with native HYPE and, for each
            one, records the launch transaction, the token&apos;s name, the creator wallet and how much HYPE the creator sent with the launch (their first buy).
          </p>
          <p>
            It then lists every wallet other than the creator that bought the token within {w} blocks of the pool opening. Elysium makes a block about every 0.1 seconds, so
            that&apos;s the first half second: buys that fast are almost always automated.
          </p>
        </>
      ),
    },
    {
      id: "numbers",
      title: "Reading the numbers",
      body: (
        <Bullets
          items={[
            <><b className="text-text">Sniped:</b> the share of launches with at least one such buy.</>,
            <><b className="text-text">Bot leaderboard:</b> wallets with two or more snipes over the last {SITE.scan.botDays} days, ranked by count.</>,
            <><b className="text-text">What gets sniped:</b> the sniped share within groups of launches (by the creator&apos;s first buy, by how new the creator wallet is, by launcher). It describes past behaviour; bots change what they look for.</>,
            <><b className="text-text">New wallet:</b> a creator that had sent two transactions or fewer before the launch.</>,
          ]}
        />
      ),
    },
    {
      id: "check",
      title: "Checking a token or wallet",
      body: (
        <p>
          Paste a token to see its launch and who bought it in the first half second. Paste a wallet to see it as a creator: how many transactions it has sent, how many
          contracts it deployed directly (SnipeScope checks the contract address of each of its transactions), its HYPE balance and its launches in the window.
        </p>
      ),
    },
    {
      id: "stake",
      title: `Staking $${t}`,
      body: (
        <Bullets
          items={[
            <>Until ${t} launches, everyone sees launches as soon as SnipeScope indexes them.</>,
            <>After launch, holders who stake at least {SITE.gate.minStake.toLocaleString("en-US")} ${t} and sign a free message keep the instant feed; others see new launches after {SITE.gate.delaySeconds / 60} minutes. The stats and leaderboard are the same for everyone.</>,
            <>Staked tokens stay yours. Unstaking starts a cooldown; when it ends you withdraw them. There are no rewards and no penalties, and nobody else can move staked tokens.</>,
          ]}
        />
      ),
    },
    {
      id: "run",
      title: "For the team: running it",
      body: (
        <>
          <p>
            The site indexes itself: each visit to the feed moves the index forward (at most every 15 seconds). On Vercel, set <span className="num">UPSTASH_REDIS_REST_URL</span>{" "}
            and <span className="num">UPSTASH_REDIS_REST_TOKEN</span> so the index survives between requests; on a VPS it&apos;s kept in <span className="num">web/.data</span>.
          </p>
          <p>
            The public Elysium RPC rate-limits busy readers. For a live site, set <span className="num">ELYSIUM_RPC_URL</span> to a private RPC (Conduit offers keys).
          </p>
        </>
      ),
    },
  ];
  return (
    <DocLayout
      label="Docs"
      title={`How ${SITE.brand.name} works`}
      summary={<p>Every HYPE-paired launch on Elysium, read from the chain: the creator, their first buy, and every wallet that bought in the first half second.</p>}
      sections={sections}
    />
  );
}
