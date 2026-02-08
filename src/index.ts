import { Hono } from 'hono'
import { cors } from 'hono/cors'
import type { Env } from './config'
import { findUnregisteredOracles } from './pocketbase'
import { submitOracleRegistration, readAllOracles, readOracleCount } from './registry'

const app = new Hono<{ Bindings: Env }>()

app.use('*', cors())

app.get('/', (c) => {
  return c.json({
    service: 'oracle-chain-registry',
    description: 'On-chain Oracle identity registry — JIBCHAIN L1',
    chain: { id: 8899, name: 'JIBCHAIN L1' },
    contract: c.env.REGISTRY_CONTRACT_ADDRESS || '(not deployed)',
  })
})

/** List all on-chain oracles */
app.get('/oracles', async (c) => {
  if (!c.env.REGISTRY_CONTRACT_ADDRESS) {
    return c.json({ error: 'Contract not deployed' }, 503)
  }

  const oracles = await readAllOracles(c.env)

  return c.json({
    count: oracles.length,
    oracles: oracles.map((o) => ({
      name: o.name,
      birthIssue: o.birthIssue,
      ownerWallet: o.ownerWallet,
      botWallet: o.botWallet,
      registeredAt: Number(o.registeredAt),
      updatedAt: Number(o.updatedAt),
    })),
  })
})

/** Get on-chain oracle count */
app.get('/oracles/count', async (c) => {
  if (!c.env.REGISTRY_CONTRACT_ADDRESS) {
    return c.json({ error: 'Contract not deployed' }, 503)
  }

  const count = await readOracleCount(c.env)
  return c.json({ count })
})

/** Manually trigger sync (same as cron) */
app.post('/sync', async (c) => {
  const result = await syncOraclesToChain(c.env)
  return c.json(result)
})

/** Core sync logic — called by cron and /sync endpoint */
async function syncOraclesToChain(env: Env) {
  const startTime = Date.now()

  try {
    const unregistered = await findUnregisteredOracles(env)

    if (unregistered.length === 0) {
      console.log('[Sync] All oracles are on-chain. Nothing to do.')
      return { synced: 0, duration: Date.now() - startTime }
    }

    const results: { name: string; txHash?: string; error?: string }[] = []

    for (const oracle of unregistered) {
      try {
        const txHash = await submitOracleRegistration(env, oracle)
        results.push({ name: oracle.name, txHash })
      } catch (error: any) {
        console.error(`[Sync] Failed to register "${oracle.name}":`, error.message)
        results.push({ name: oracle.name, error: error.message })
      }
    }

    const synced = results.filter((r) => r.txHash).length
    const failed = results.filter((r) => r.error).length

    console.log(`[Sync] Done. Synced: ${synced}, Failed: ${failed}, Duration: ${Date.now() - startTime}ms`)

    return { synced, failed, results, duration: Date.now() - startTime }
  } catch (error: any) {
    console.error('[Sync] Fatal error:', error.message)
    return { synced: 0, error: error.message, duration: Date.now() - startTime }
  }
}

/** CF Worker exports — fetch for HTTP, scheduled for cron */
export default {
  fetch: app.fetch,
  scheduled: async (event: ScheduledEvent, env: Env, ctx: ExecutionContext) => {
    ctx.waitUntil(syncOraclesToChain(env))
  },
}
