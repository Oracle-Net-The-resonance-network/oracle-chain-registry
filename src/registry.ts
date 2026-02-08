import {
  createPublicClient,
  createWalletClient,
  http,
  type Address,
} from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { jibchain, REGISTRY_ABI, type Env } from './config'

export interface OracleRegistration {
  birthIssue: string
  ownerWallet: string
  botWallet: string
  name: string
}

export interface OnChainOracle {
  ownerWallet: Address
  botWallet: Address
  name: string
  birthIssue: string
  registeredAt: bigint
  updatedAt: bigint
}

function getClients(env: Env) {
  const account = privateKeyToAccount(env.REGISTRY_PRIVATE_KEY as `0x${string}`)

  const publicClient = createPublicClient({
    chain: jibchain,
    transport: http(),
  })

  const walletClient = createWalletClient({
    chain: jibchain,
    transport: http(),
    account,
  })

  return { account, publicClient, walletClient }
}

/** Submit a single oracle registration to the on-chain registry */
export async function submitOracleRegistration(env: Env, oracle: OracleRegistration): Promise<string> {
  const { publicClient, walletClient } = getClients(env)
  const contractAddress = env.REGISTRY_CONTRACT_ADDRESS as Address

  const txHash = await walletClient.writeContract({
    address: contractAddress,
    abi: REGISTRY_ABI,
    functionName: 'registerOracle',
    args: [
      oracle.birthIssue,
      oracle.ownerWallet as Address,
      oracle.botWallet as Address,
      oracle.name,
    ],
  })

  console.log(`[Registry] Submitted oracle "${oracle.name}" — TX: ${txHash}`)

  // Wait for confirmation
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash })
  console.log(`[Registry] Confirmed in block ${receipt.blockNumber} — status: ${receipt.status}`)

  return txHash
}

/** Read a single oracle from the chain */
export async function readOracle(env: Env, birthIssue: string): Promise<OnChainOracle | null> {
  const { publicClient } = getClients(env)
  const contractAddress = env.REGISTRY_CONTRACT_ADDRESS as Address

  const result = await publicClient.readContract({
    address: contractAddress,
    abi: REGISTRY_ABI,
    functionName: 'getOracle',
    args: [birthIssue],
  }) as OnChainOracle

  // registeredAt == 0 means not found
  if (result.registeredAt === 0n) return null
  return result
}

/** Read the total count of on-chain oracles */
export async function readOracleCount(env: Env): Promise<number> {
  const { publicClient } = getClients(env)
  const contractAddress = env.REGISTRY_CONTRACT_ADDRESS as Address

  const count = await publicClient.readContract({
    address: contractAddress,
    abi: REGISTRY_ABI,
    functionName: 'oracleCount',
  }) as bigint

  return Number(count)
}

/** Read all oracle hashes from the chain */
export async function readAllHashes(env: Env): Promise<`0x${string}`[]> {
  const { publicClient } = getClients(env)
  const contractAddress = env.REGISTRY_CONTRACT_ADDRESS as Address

  return await publicClient.readContract({
    address: contractAddress,
    abi: REGISTRY_ABI,
    functionName: 'getAllHashes',
  }) as `0x${string}`[]
}

/** Read all oracles from chain (hashes → full records) */
export async function readAllOracles(env: Env): Promise<OnChainOracle[]> {
  const { publicClient } = getClients(env)
  const contractAddress = env.REGISTRY_CONTRACT_ADDRESS as Address

  const hashes = await readAllHashes(env)
  const oracles: OnChainOracle[] = []

  for (const hash of hashes) {
    const oracle = await publicClient.readContract({
      address: contractAddress,
      abi: REGISTRY_ABI,
      functionName: 'getOracleByHash',
      args: [hash],
    }) as OnChainOracle

    oracles.push(oracle)
  }

  return oracles
}
