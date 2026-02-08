#!/usr/bin/env bun
/**
 * Deploy OracleRegistry contract to JIBCHAIN L1
 *
 * Prerequisites:
 *   - REGISTRY_PRIVATE_KEY env var (or .dev.vars)
 *   - Funded wallet with JBC for gas
 *   - solc installed: `brew install solidity` or `bun add -g solc`
 *
 * Usage:
 *   bun scripts/deploy-registry.ts
 */

import { createPublicClient, createWalletClient, http, type Hex } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { jibchain } from '../src/config'
import { execSync } from 'child_process'
import { existsSync, mkdirSync, writeFileSync } from 'fs'
import { resolve, dirname } from 'path'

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

// Compile the contract
console.log('\nCompiling OracleRegistry.sol...')
const contractPath = resolve(dirname(import.meta.dir), 'contracts', 'OracleRegistry.sol')

// Try solc first, fall back to solcjs
let abi: any
let bytecode: Hex

try {
  const output = execSync(
    `solc --combined-json abi,bin --optimize --optimize-runs 200 ${contractPath}`,
    { encoding: 'utf-8' }
  )
  const compiled = JSON.parse(output)
  const contractKey = Object.keys(compiled.contracts).find((k) => k.endsWith(':OracleRegistry'))
  if (!contractKey) throw new Error('Contract not found in compilation output')

  abi = JSON.parse(compiled.contracts[contractKey].abi)
  bytecode = `0x${compiled.contracts[contractKey].bin}` as Hex
} catch (e: any) {
  console.error('Failed to compile with solc:', e.message)
  console.error('\nInstall solc: brew install solidity')
  console.error('Or compile manually and provide ABI + bytecode')
  process.exit(1)
}

console.log(`Compiled. Bytecode: ${bytecode.length} chars`)

// Save ABI for reference
const artifactsDir = resolve(dirname(import.meta.dir), 'contracts', 'artifacts')
if (!existsSync(artifactsDir)) mkdirSync(artifactsDir, { recursive: true })
writeFileSync(resolve(artifactsDir, 'OracleRegistry.abi.json'), JSON.stringify(abi, null, 2))
writeFileSync(resolve(artifactsDir, 'OracleRegistry.bin'), bytecode)
console.log('Saved artifacts to contracts/artifacts/')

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
