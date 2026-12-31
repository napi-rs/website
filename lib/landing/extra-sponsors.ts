// Hand-curated sponsors merged into the GitHub-derived wall. The live loader
// only reads `sponsorshipsAsMaintainer` on the `napi-rs` org, so a sponsor who
// paid a maintainer's personal GitHub Sponsors account never appears unless
// they are listed here. mergeExtraSponsors() is applied both after the GitHub
// fetch (so KV snapshots / README cards pick them up) and when reading the KV
// cache (so a stale snapshot from before this list existed still shows them).
// De-duped by name and url so a later org-level sponsorship of the same party
// does not render twice.

import type { WashedSponsor, WashedSponsors } from './sponsors.ts'

export interface ExtraSponsor {
  tier: keyof WashedSponsors
  sponsor: WashedSponsor
}

// Official dark-background color logomark from https://neon.com/brand (PNG so
// the /sponsors.{svg,png} inliner can embed it; satori/resvg reject SVG).
// $300 one-time maps to Gold: load-sponsors buckets monthlyPriceInDollars >= 200
// as gold even for one-time payments (only the sliver tier is recurring-only).
export const EXTRA_SPONSORS: ExtraSponsor[] = [
  {
    tier: 'gold',
    sponsor: {
      name: 'Neon',
      img: '/img/sponsors/neon.png',
      url: 'https://neon.com',
    },
  },
]

function sameSponsor(a: WashedSponsor, b: WashedSponsor): boolean {
  return (
    a.name.localeCompare(b.name, undefined, { sensitivity: 'accent' }) === 0 ||
    a.url === b.url
  )
}

export function mergeExtraSponsors(washed: WashedSponsors): WashedSponsors {
  const next: WashedSponsors = {
    specialThanks: [...washed.specialThanks],
    platinum: [...washed.platinum],
    gold: [...washed.gold],
    sliver: [...washed.sliver],
    backers: [...washed.backers],
  }
  const all = () => [
    ...next.specialThanks,
    ...next.platinum,
    ...next.gold,
    ...next.sliver,
    ...next.backers,
  ]
  for (const { tier, sponsor } of EXTRA_SPONSORS) {
    if (all().some((item) => sameSponsor(item, sponsor))) continue
    next[tier] = [sponsor, ...next[tier]]
  }
  return next
}

function dropExtras(items: WashedSponsor[]): WashedSponsor[] {
  return items.filter(
    (item) => !EXTRA_SPONSORS.some(({ sponsor }) => sameSponsor(item, sponsor)),
  )
}

// GitHub-derived tiers with extras stripped. Used by the refresh degraded-fetch
// guard: extras-only (Neon on an otherwise empty wall) must NOT look like a
// healthy snapshot, or a GitHub outage would clobber KV/R2 with just extras.
export function withoutExtraSponsors(washed: WashedSponsors): WashedSponsors {
  return {
    specialThanks: dropExtras(washed.specialThanks),
    platinum: dropExtras(washed.platinum),
    gold: dropExtras(washed.gold),
    sliver: dropExtras(washed.sliver),
    backers: dropExtras(washed.backers),
  }
}

export function isGitHubDerivedEmpty(washed: WashedSponsors): boolean {
  const github = withoutExtraSponsors(washed)
  return (
    github.specialThanks.length === 0 &&
    github.platinum.length === 0 &&
    github.gold.length === 0 &&
    github.sliver.length === 0 &&
    github.backers.length === 0
  )
}
