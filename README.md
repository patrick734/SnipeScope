# SnipeScope ($SCOPE)

Every HYPE-paired token launch on **Elysium mainnet** (chain 99901), as it happens: the creator, their first buy, and
every wallet that bought within 5 blocks (about half a second) of the pool opening. Those are almost always bots.

| Folder | What's in it |
|---|---|
| `web/` | Next.js site with its own indexer: live launches, bot leaderboard, what gets sniped, a token/wallet checker, staking |
| `contracts/` | Foundry: `ScopeStake` (stake $SCOPE for the instant feed), tests, deploy script |

## How it works

`web/src/lib/indexer.server.ts` follows the Uniswap v4 PoolManager's `Initialize` events for pools paired with native
HYPE. For each launch it reads the launch transaction (creator, their nonce, HYPE sent), the token's name, and the
`Transfer`s out of the PoolManager in the next `snipeBlocks` blocks. Every visit to the feed moves the index forward by
one bounded step (at most every 15 seconds), so the site keeps itself current without a separate worker. Reads are paced
and retried: a failed read fails the step rather than recording a launch as unsniped.

State lives in Upstash Redis when `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` are set (needed on Vercel), or in
`web/.data/scope.json` on a VPS. The public Elysium RPC rate-limits busy readers, so set `ELYSIUM_RPC_URL` to a private
RPC (for example a Conduit key) for the live site.

The checker looks up a token's launch (searching the chain if it's older than the window) or a wallet's creator profile:
transactions sent, contracts deployed directly (the CREATE address of each of its nonces that holds code), balance.

## ScopeStake

Stake $SCOPE to keep the instant feed after launch (others see new launches after `gate.delaySeconds`). Unstaking starts
a cooldown (at most 30 days, 7 by default), then you withdraw. No rewards, no penalties, no admin access to staked
tokens. It deploys before $SCOPE exists; the owner sets the token once.

## Tests

```bash
cd contracts && npm install && forge test        # 5 tests
cd ../web && npm install && npm run typecheck && npm run build
```

## Launch runbook

1. **Deploy ScopeStake** (before $SCOPE launches): `OWNER=0x… forge script script/Deploy.s.sol --rpc-url elysium --broadcast --account deployer`
2. **Put the site online** (Vercel, root directory `web`, with the Upstash and RPC variables above). It works from day
   one; until staking is configured, everyone gets the instant feed.
3. **After $SCOPE launches:** `cast send <ScopeStake> 'setToken(address)' <token> --account deployer --rpc-url elysium`,
   then fill `addresses.stake` and `addresses.token` in `web/src/config/site.ts`.
