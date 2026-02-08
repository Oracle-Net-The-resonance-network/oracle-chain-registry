# oracle-chain-registry

On-chain Oracle identity registry on JIBCHAIN L1. Syncs oracle registrations from PocketBase to an immutable smart contract.

## Setup

```bash
bun install
```

## Deploy Contract

```bash
# 1. Generate a wallet (or use existing)
cast wallet new

# 2. Fund with JBC from https://faucet.jibchain.net

# 3. Deploy
REGISTRY_PRIVATE_KEY=0x... bun scripts/deploy-registry.ts

# 4. Update wrangler.toml with the contract address
```

## Deploy Worker

```bash
# Set secrets
wrangler secret put REGISTRY_PRIVATE_KEY
wrangler secret put PB_ADMIN_EMAIL
wrangler secret put PB_ADMIN_PASSWORD

# Deploy
bun run deploy
```

## Scripts

```bash
# Read all on-chain oracles
REGISTRY_CONTRACT_ADDRESS=0x... bun scripts/read-registry.ts

# Backfill existing PB oracles to chain
source .dev.vars && bun scripts/backfill-registry.ts
```

## API

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | Service info |
| `/oracles` | GET | List all on-chain oracles |
| `/oracles/count` | GET | Oracle count |
| `/sync` | POST | Manually trigger sync |

## Architecture

```
PocketBase (oracles) → poll every 5 min → CF Worker → JIBCHAIN L1 (OracleRegistry)
```

Chain: JIBCHAIN L1, Chain ID 8899, Explorer: https://exp.jibchain.net
