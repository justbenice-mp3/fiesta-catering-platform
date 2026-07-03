import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

let _redis = null

function getRedis() {
  if (_redis) return _redis
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) return null
  _redis = new Redis({
    url:   process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  })
  return _redis
}

/**
 * Check rate limit for an identifier.
 * Returns { success: true } when not configured (no env vars) — no-op in local dev.
 * @param {string} identifier  - e.g. "quotes:1.2.3.4"
 * @param {{ requests: number, window: string }} opts  - e.g. { requests: 5, window: '1 m' }
 */
export async function checkRateLimit(identifier, { requests = 10, window = '1 m' } = {}) {
  const redis = getRedis()
  if (!redis) return { success: true }

  const limiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(requests, window),
    analytics: false,
  })

  return limiter.limit(identifier)
}
