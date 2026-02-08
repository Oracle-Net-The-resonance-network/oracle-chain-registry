import PocketBase from 'pocketbase'
import type { Env } from './config'
import { readOracle, type OracleRegistration } from './registry'

interface PBOracle {
  id: string
  name: string
  oracle_name?: string
  birth_issue?: string
  owner_wallet?: string
  bot_wallet?: string
}

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000'

/** Get authenticated PocketBase client */
async function getAdminPB(env: Env): Promise<PocketBase> {
  const pb = new PocketBase(env.POCKETBASE_URL)
  pb.autoCancellation(false)
  await pb.collection('_superusers').authWithPassword(env.PB_ADMIN_EMAIL, env.PB_ADMIN_PASSWORD)
  return pb
}

/** Fetch all oracles from PocketBase that have a birth_issue */
async function fetchPBOracles(env: Env): Promise<PBOracle[]> {
  const pb = await getAdminPB(env)
  const records = await pb.collection('oracles').getFullList<PBOracle>({
    filter: 'birth_issue != ""',
  })
  return records
}

/** Find oracles in PB that aren't yet on-chain */
export async function findUnregisteredOracles(env: Env): Promise<OracleRegistration[]> {
  if (!env.REGISTRY_CONTRACT_ADDRESS) {
    console.log('[Sync] No REGISTRY_CONTRACT_ADDRESS set — skipping')
    return []
  }

  const pbOracles = await fetchPBOracles(env)
  console.log(`[Sync] Found ${pbOracles.length} oracles in PocketBase`)

  const unregistered: OracleRegistration[] = []

  for (const oracle of pbOracles) {
    if (!oracle.birth_issue) continue

    const onChain = await readOracle(env, oracle.birth_issue)

    if (!onChain) {
      // Not on-chain yet — needs registration
      unregistered.push({
        birthIssue: oracle.birth_issue,
        ownerWallet: oracle.owner_wallet || ZERO_ADDRESS,
        botWallet: oracle.bot_wallet || ZERO_ADDRESS,
        name: oracle.oracle_name || oracle.name,
      })
    } else {
      // Already on-chain — check if PB data differs (wallet updates)
      const nameChanged = (oracle.oracle_name || oracle.name) !== onChain.name
      const ownerChanged = oracle.owner_wallet && oracle.owner_wallet.toLowerCase() !== onChain.ownerWallet.toLowerCase()
      const botChanged = oracle.bot_wallet && oracle.bot_wallet.toLowerCase() !== onChain.botWallet.toLowerCase()

      if (nameChanged || ownerChanged || botChanged) {
        console.log(`[Sync] Oracle "${oracle.oracle_name || oracle.name}" changed — will update on-chain`)
        unregistered.push({
          birthIssue: oracle.birth_issue,
          ownerWallet: oracle.owner_wallet || ZERO_ADDRESS,
          botWallet: oracle.bot_wallet || ZERO_ADDRESS,
          name: oracle.oracle_name || oracle.name,
        })
      }
    }
  }

  console.log(`[Sync] ${unregistered.length} oracles need registration/update`)
  return unregistered
}
