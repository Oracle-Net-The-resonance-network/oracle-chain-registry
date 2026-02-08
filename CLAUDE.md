# Oracle Chain Registry

> On-chain Oracle identity registry — JIBCHAIN L1

## What This Is

A Cloudflare Worker that syncs oracle registrations from PocketBase to an immutable on-chain registry on JIBCHAIN L1 (Chain ID 8899). Fully decoupled from `oracle-universe-api`.

## Architecture

```
PocketBase (oracles collection)
    ↓ poll (cron every 5 min)
oracle-chain-registry (CF Worker)
    ↓ submitOracleRegistration()
JIBCHAIN L1 (OracleRegistry contract)
```

## Key Files

| File | Purpose |
|------|---------|
| `src/index.ts` | Hono app + scheduled cron handler |
| `src/config.ts` | JIBCHAIN chain def, contract ABI, Env type |
| `src/registry.ts` | Viem blockchain submission + reading |
| `src/pocketbase.ts` | Poll PB for unregistered oracles |
| `src-sol/OracleRegistry.sol` | Solidity contract source |
| `test-sol/OracleRegistry.t.sol` | Foundry tests (10 tests) |
| `foundry.toml` | Foundry config |
| `scripts/deploy-registry.ts` | Deploy contract to JIBCHAIN |
| `scripts/read-registry.ts` | Read all oracles from chain |
| `scripts/backfill-registry.ts` | One-time backfill existing oracles |

## Deploy

```bash
wrangler deploy --minify
```

## Secrets

Set via `wrangler secret put`:
- `REGISTRY_PRIVATE_KEY` — Signer wallet private key
- `PB_ADMIN_EMAIL` — PocketBase admin email
- `PB_ADMIN_PASSWORD` — PocketBase admin password

## Philosophy

This service embodies **Nothing is Deleted** — once an oracle is registered on-chain, it exists forever. PocketBase may wipe, but the chain remembers.
