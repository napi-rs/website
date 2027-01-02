// @vitest-environment node
//
// Guard the en-at-root rewrite/redirect pairing in void.json.
//
// English pages live under `pages/en/…` and are served at unprefixed public
// URLs via `routing.rewrites` (`/` → `/en`, `/docs/*` → `/en/docs/:splat`, …).
// Inverse 301s (`/en` → `/`, `/en/*` → `/:splat`) look like canonicalisation,
// but they close a self-loop on void.cloud:
//
//   1. CI is `yarn build` then `void deploy --skip-build`. `vite build` does
//      not set VOID_DEPLOY_PROJECT_ID, so the worker is compiled with
//      managedDispatch=false and still runs routing middleware.
//   2. Platform dispatch (void >= 1.22.0) also applies the same rules, rewriting
//      `/` → `/en` (and `/docs/x` → `/en/docs/x`) before the worker.
//   3. The worker does not treat that as an internal rewrite (`c.originalUrl()`
//      is only hydrated from `X-Void-Original-URL` when managedDispatch is
//      true), so it applies `/en` → `/` (or `/en/*` → `/:splat`) and 301s back
//      to the public URL — an infinite redirect.
//
// `/cn` and `/pt-BR` never hit those rewrites, so they stayed 200.
//
// Run: GITHUB_TOKEN=dummy vp test run lib/routing/void-json.test.ts
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { describe, it, expect } from 'vite-plus/test'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const config = JSON.parse(readFileSync(join(root, 'void.json'), 'utf8')) as {
  routing: {
    redirects: Record<string, unknown>
    rewrites: Record<string, string>
  }
}

describe('void.json en-at-root routing', () => {
  it('rewrites public English URLs onto the internal /en tree', () => {
    expect(config.routing.rewrites['/']).toBe('/en')
    expect(config.routing.rewrites['/docs/*']).toBe('/en/docs/:splat')
    expect(config.routing.rewrites['/blog/*']).toBe('/en/blog/:splat')
    expect(config.routing.rewrites['/changelog/*']).toBe('/en/changelog/:splat')
  })

  it('does not 301 /en back onto the public URLs those rewrites serve', () => {
    // Inverse redirects + en-at-root rewrites are a production self-loop.
    // Canonical English URLs stay unprefixed via the rewrites; `/en` and
    // `/en/…` may now 200 as aliases (rel=canonical still points at root).
    expect(config.routing.redirects['/en']).toBeUndefined()
    expect(config.routing.redirects['/en/*']).toBeUndefined()
  })
})
