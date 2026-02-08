#!/usr/bin/env bun
/**
 * Backfill existing oracles from PocketBase to on-chain registry.
 * One-time script — run after deploying the contract.
 *
 * Usage:
 *   REGISTRY_PRIVATE_KEY=0x... \
 *   REGISTRY_CONTRACT_ADDRESS=0x... \
 *   PB_ADMIN_EMAIL=... \
 *   PB_ADMIN_PASSWORD=... \
 *   bun scripts/backfill-registry.ts
 *
 *   # or with .dev.vars file:
 *   source .dev.vars && bun scripts/backfill-registry.ts
 */

import PocketBase from 'pocketbase'
import { submitOracleRegistration, readOracle, readOracleCount, type OracleRegistration } from '../src/registry'
import type { Env } from '../src/config'

const POCKETBASE_URL = process.env.POCKETBASE_URL || 'https://jellyfish-app-xml6o.ondigitalocean.app'
const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000'

const required = ['REGISTRY_PRIVATE_KEY', 'REGISTRY_CONTRACT_ADDRESS', 'PB_ADMIN_EMAIL', 'PB_ADMIN_PASSWORD']
for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing env var: ${key}`)
    process.exit(1)
  }
}

const env: Env = {
  POCKETBASE_URL,
  REGISTRY_CONTRACT_ADDRESS: process.env.REGISTRY_CONTRACT_ADDRESS!,
  REGISTRY_PRIVATE_KEY: process.env.REGISTRY_PRIVATE_KEY!,
  PB_ADMIN_EMAIL: process.env.PB_ADMIN_EMAIL!,
  PB_ADMIN_PASSWORD: process.env.PB_ADMIN_PASSWORD!,
}

// Connect to PocketBase
const pb = new PocketBase(POCKETBASE_URL)
pb.autoCancellation(false)
await pb.collection('_superusers').authWithPassword(env.PB_ADMIN_EMAIL, env.PB_ADMIN_PASSWORD)

// Fetch all oracles with birth issues
const pbOracles = await pb.collection('oracles').getFullList({
  filter: 'birth_issue != ""',
})

console.log(`Found ${pbOracles.length} oracles in PocketBase with birth issues`)

const currentCount = await readOracleCount(env)
console.log(`Currently ${currentCount} oracles on-chain\n`)

let synced = 0
let skipped = 0
let failed = 0

for (const oracle of pbOracles) {
  const name = oracle.oracle_name || oracle.name
  const birthIssue = oracle.birth_issue

  if (!birthIssue) {
    skipped++
    continue
  }

  // Check if already on-chain
  const existing = await readOracle(env, birthIssue)
  if (existing) {
    console.log(`  SKIP  "${name}" — already on-chain`)
    skipped++
    continue
  }

  const registration: OracleRegistration = {
    birthIssue,
    ownerWallet: oracle.owner_wallet || ZERO_ADDRESS,
    botWallet: oracle.bot_wallet || ZERO_ADDRESS,
    name,
  }

  try {
    const txHash = await submitOracleRegistration(env, registration)
    console.log(`  SYNC  "${name}" — TX: ${txHash}`)
    synced++
  } catch (error: any) {
    console.error(`  FAIL  "${name}" — ${error.message}`)
    failed++
  }
}

console.log(`\nBackfill complete:`)
console.log(`  Synced:  ${synced}`)
console.log(`  Skipped: ${skipped} (already on-chain or no birth issue)`)
console.log(`  Failed:  ${failed}`)

const newCount = await readOracleCount(env)
console.log(`\nOn-chain oracle count: ${currentCount} → ${newCount}`)
