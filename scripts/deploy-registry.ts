#!/usr/bin/env bun
/**
 * Deploy OracleRegistry contract to JIBCHAIN L1
 *
 * Prerequisites:
 *   - REGISTRY_PRIVATE_KEY env var (or .dev.vars)
 *   - Funded wallet with JBC for gas
 *   - Foundry installed (forge build)
 *
 * Usage:
 *   bun scripts/deploy-registry.ts
 *
 * Or use forge directly:
 *   forge create src-sol/OracleRegistry.sol:OracleRegistry \
 *     --rpc-url https://rpc-l1.jibchain.net \
 *     --private-key $REGISTRY_PRIVATE_KEY \
 *     --constructor-args $DEPLOYER_ADDRESS
 */

import { createPublicClient, createWalletClient, http, type Hex } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { jibchain } from '../src/config'
import { execSync } from 'child_process'
import { readFileSync } from 'fs'
import { resolve } from 'path'

const privateKey = process.env.REGISTRY_PRIVATE_KEY
if (!privateKey) {
  console.error('Set REGISTRY_PRIVATE_KEY env var first')
  console.error('  export REGISTRY_PRIVATE_KEY=0x...')
  process.exit(1)
}

const account = privateKeyToAccount(privateKey as `0x${string}`)
console.log(`Deployer: ${account.address}`)

// Check balance
const publicClient = createPublicClient({
  chain: jibchain,
  transport: http(),
})

const balance = await publicClient.getBalance({ address: account.address })
console.log(`Balance: ${Number(balance) / 1e18} JBC`)

if (balance === 0n) {
  console.error('Wallet has no JBC. Fund it first.')
  process.exit(1)
}

// Build with Forge
console.log('\nBuilding with Forge...')
const projectRoot = resolve(import.meta.dir, '..')

try {
  execSync('forge build', { cwd: projectRoot, stdio: 'inherit' })
} catch {
  console.error('forge build failed')
  process.exit(1)
}

// Read Forge artifacts
const artifactPath = resolve(projectRoot, 'out', 'OracleRegistry.sol', 'OracleRegistry.json')
const artifact = JSON.parse(readFileSync(artifactPath, 'utf-8'))
const abi = artifact.abi
const bytecode = artifact.bytecode.object as Hex

console.log(`Compiled. Bytecode: ${bytecode.length} chars`)

// Deploy
console.log(`\nDeploying to JIBCHAIN L1 (Chain ID 8899)...`)
console.log(`Registrar: ${account.address} (same as deployer)`)

const walletClient = createWalletClient({
  chain: jibchain,
  transport: http(),
  account,
})

const txHash = await walletClient.deployContract({
  abi,
  bytecode,
  args: [account.address], // registrar = deployer
})

console.log(`TX: ${txHash}`)
console.log(`Explorer: https://exp.jibchain.net/tx/${txHash}`)

console.log('\nWaiting for confirmation...')
const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash })

console.log(`\nContract deployed!`)
console.log(`  Address:  ${receipt.contractAddress}`)
console.log(`  Block:    ${receipt.blockNumber}`)
console.log(`  Gas used: ${receipt.gasUsed}`)
console.log(`  Explorer: https://exp.jibchain.net/address/${receipt.contractAddress}`)

console.log(`\nNext steps:`)
console.log(`  1. Update wrangler.toml: REGISTRY_CONTRACT_ADDRESS = "${receipt.contractAddress}"`)
console.log(`  2. Run: bun scripts/backfill-registry.ts`)
