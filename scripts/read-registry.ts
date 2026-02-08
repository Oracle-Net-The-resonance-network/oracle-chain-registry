#!/usr/bin/env bun
/**
 * Read all oracles from the on-chain OracleRegistry
 *
 * Usage:
 *   REGISTRY_CONTRACT_ADDRESS=0x... bun scripts/read-registry.ts
 *   # or with .dev.vars file
 */

import { createPublicClient, http, type Address } from 'viem'
import { jibchain, REGISTRY_ABI } from '../src/config'

const contractAddress = process.env.REGISTRY_CONTRACT_ADDRESS
if (!contractAddress) {
  console.error('Set REGISTRY_CONTRACT_ADDRESS env var')
  process.exit(1)
}

const publicClient = createPublicClient({
  chain: jibchain,
  transport: http(),
})

console.log(`Reading OracleRegistry at ${contractAddress}`)
console.log(`Chain: JIBCHAIN L1 (8899)\n`)

// Get count
const count = await publicClient.readContract({
  address: contractAddress as Address,
  abi: REGISTRY_ABI,
  functionName: 'oracleCount',
}) as bigint

console.log(`Total oracles: ${count}\n`)

if (count === 0n) {
  console.log('No oracles registered yet.')
  process.exit(0)
}

// Get all hashes
const hashes = await publicClient.readContract({
  address: contractAddress as Address,
  abi: REGISTRY_ABI,
  functionName: 'getAllHashes',
}) as `0x${string}`[]

// Read each oracle
for (let i = 0; i < hashes.length; i++) {
  const oracle = await publicClient.readContract({
    address: contractAddress as Address,
    abi: REGISTRY_ABI,
    functionName: 'getOracleByHash',
    args: [hashes[i]],
  }) as any

  const registeredAt = new Date(Number(oracle.registeredAt) * 1000).toISOString()
  const updatedAt = new Date(Number(oracle.updatedAt) * 1000).toISOString()

  console.log(`--- Oracle #${i + 1} ---`)
  console.log(`  Name:         ${oracle.name}`)
  console.log(`  Birth Issue:  ${oracle.birthIssue}`)
  console.log(`  Owner Wallet: ${oracle.ownerWallet}`)
  console.log(`  Bot Wallet:   ${oracle.botWallet}`)
  console.log(`  Registered:   ${registeredAt}`)
  console.log(`  Updated:      ${updatedAt}`)
  console.log(`  Hash:         ${hashes[i]}`)
  console.log()
}

console.log(`Explorer: https://exp.jibchain.net/address/${contractAddress}`)
