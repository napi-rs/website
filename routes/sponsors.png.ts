// routes/sponsors.png.ts
// GET /sponsors.png — the sponsor wall as a PNG (works everywhere: GitHub, npm,
// crates.io). Serves the cron/webhook-warmed blob from R2 via the KV manifest;
// on a cold cache miss it renders this one from the cached sponsor list (KV
// snapshot first, live GitHub only when KV has none) AND kicks off a background
// refresh (force) that warms all 4 blobs (svg/png x light/dark) for next time.
import { defineHandler } from 'void'
import yogaWasm from 'satori/yoga.wasm'
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm'
import { getCachedSponsors } from '../lib/landing/get-sponsors.ts'
import { parseTheme } from '../lib/sponsors-image/theme.ts'
import {
  loadFonts,
  readAsset,
  type AssetsFetcher,
} from '../lib/sponsors-image/fonts.ts'
import { ensureYoga } from '../lib/sponsors-image/card.ts'
import { ensureResvg } from '../lib/sponsors-image/resvg.ts'
import { renderSponsorsImage } from '../lib/sponsors-image/render.ts'
import {
  readImage,
  claimWarmSlot,
  type KVStore,
  type R2Store,
} from '../lib/sponsors-cache/store.ts'
import { refreshSponsorsCache } from '../lib/sponsors-cache/refresh.ts'

const CACHE_CONTROL =
  'public, s-maxage=600, max-age=600, stale-while-revalidate=86400'

export const GET = defineHandler(async (c) => {
  const theme = parseTheme(c.req.query('theme'))
  const e = c.env as unknown as {
    KV?: KVStore
    STORAGE?: R2Store
    ASSETS: AssetsFetcher
  }

  // Warm path: serve the cron/webhook-rendered blob straight from R2.
  if (e.KV && e.STORAGE) {
    const cached = await readImage(e.KV, e.STORAGE, 'png', theme)
    if (cached) {
      return new Response(cached.body as BodyInit, {
        headers: {
          'Content-Type': cached.contentType,
          'Cache-Control': CACHE_CONTROL,
        },
      })
    }
  }

  // Cold miss: render THIS request from the cached list, then warm all 4 blobs in
  // the background. KV-first (not a bare live fetch) so a GitHub outage can't make
  // us serve — and CDN-cache — an empty wall while good sponsor data sits in KV.
  await ensureYoga(yogaWasm)
  await ensureResvg(resvgWasm)
  const sponsors = await getCachedSponsors(e.KV)
  const fonts = await loadFonts((path) => readAsset(e.ASSETS, c.req.url, path))
  const { body, contentType } = await renderSponsorsImage({
    format: 'png',
    theme,
    sponsors,
    fonts,
  })
  // Only one cold miss per ~minute queues the forced warm (see claimWarmSlot);
  // the rest just serve their own render.
  if (e.KV && e.STORAGE && (await claimWarmSlot(e.KV))) {
    const kv = e.KV
    const r2 = e.STORAGE
    c.executionCtx.waitUntil(
      refreshSponsorsCache({
        kv,
        r2,
        // Reuse the data we just rendered from — a second bypassed fetch could
        // degrade to empty; the refresh's isEmpty guard already refuses to
        // publish empty, and reusing keeps the served image and warmed blob in
        // sync.
        loadFresh: () => Promise.resolve(sponsors),
        loadFonts: () => loadFonts((p) => readAsset(e.ASSETS, c.req.url, p)),
        yogaWasm,
        resvgWasm,
        force: true,
      }),
    )
  }
  return new Response(body as BodyInit, {
    headers: { 'Content-Type': contentType, 'Cache-Control': CACHE_CONTROL },
  })
})
