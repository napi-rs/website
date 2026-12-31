// @vitest-environment node
// lib/landing/get-sponsors.test.ts
import { describe, it, expect, vi } from 'vitest'
import { getCachedSponsors } from './get-sponsors.ts'
import { DATA_KEY, type KVStore } from '../sponsors-cache/store.ts'
import type { WashedSponsors } from './sponsors.ts'

const cached: WashedSponsors = {
  specialThanks: [],
  platinum: [{ name: 'KV', img: 'i', url: 'u' }],
  gold: [],
  sliver: [],
  backers: [],
}
const live: WashedSponsors = {
  specialThanks: [],
  platinum: [{ name: 'LIVE', img: 'i', url: 'u' }],
  gold: [],
  sliver: [],
  backers: [],
}

function kvWith(entries: Record<string, string>): KVStore {
  return {
    async get(k: string) {
      return entries[k] ?? null
    },
    async put() {},
  }
}

describe('getCachedSponsors', () => {
  it('returns the KV snapshot without calling live when present', async () => {
    const loadLive = vi.fn(async () => live)
    const out = await getCachedSponsors(
      kvWith({ [DATA_KEY]: JSON.stringify(cached) }),
      loadLive,
    )
    expect(out.platinum[0].name).toBe('KV')
    expect(loadLive).not.toHaveBeenCalled()
  })
  it('merges hand-curated extras onto a KV snapshot that predates them', async () => {
    const loadLive = vi.fn(async () => live)
    const out = await getCachedSponsors(
      kvWith({ [DATA_KEY]: JSON.stringify(cached) }),
      loadLive,
    )
    expect(out.gold.map((s) => s.name)).toEqual(['Neon'])
    expect(out.gold[0].url).toBe('https://neon.com')
    expect(loadLive).not.toHaveBeenCalled()
  })
  it('still merges extras onto a degraded (empty) live fetch', async () => {
    const emptyLive: WashedSponsors = {
      specialThanks: [],
      platinum: [],
      gold: [],
      sliver: [],
      backers: [],
    }
    const loadLive = vi.fn(async () => emptyLive)
    const out = await getCachedSponsors(undefined, loadLive)
    expect(out.gold.map((s) => s.name)).toEqual(['Neon'])
    expect(out.platinum).toEqual([])
  })
  it('falls back to live when KV is empty', async () => {
    const loadLive = vi.fn(async () => live)
    const out = await getCachedSponsors(kvWith({}), loadLive)
    expect(out.platinum[0].name).toBe('LIVE')
    expect(loadLive).toHaveBeenCalledOnce()
  })
  it('falls back to live when KV binding is missing', async () => {
    const loadLive = vi.fn(async () => live)
    const out = await getCachedSponsors(undefined, loadLive)
    expect(out.platinum[0].name).toBe('LIVE')
  })
  it('corrupt KV data falls back to the live loader', async () => {
    const loadLive = vi.fn(async () => live)
    const out = await getCachedSponsors(
      kvWith({ [DATA_KEY]: '{not json' }),
      loadLive,
    )
    expect(out.platinum[0].name).toBe('LIVE')
    expect(loadLive).toHaveBeenCalledOnce()
  })
  it('falls back to live when the KV read rejects', async () => {
    const loadLive = vi.fn(async () => live)
    const kv: KVStore = {
      async get() {
        throw new Error('KV transient failure')
      },
      async put() {},
    }
    const out = await getCachedSponsors(kv, loadLive)
    expect(out.platinum[0].name).toBe('LIVE')
    expect(loadLive).toHaveBeenCalledOnce()
  })
})
