// @vitest-environment node
import { describe, it, expect } from 'vite-plus/test'
import {
  EXTRA_SPONSORS,
  isGitHubDerivedEmpty,
  mergeExtraSponsors,
} from './extra-sponsors.ts'
import type { WashedSponsors } from './sponsors.ts'

function empty(): WashedSponsors {
  return {
    specialThanks: [],
    platinum: [],
    gold: [],
    sliver: [],
    backers: [],
  }
}

describe('EXTRA_SPONSORS', () => {
  it('lists Neon as a gold sponsor linking at neon.com with a local official logo', () => {
    expect(EXTRA_SPONSORS).toEqual([
      {
        tier: 'gold',
        sponsor: {
          name: 'Neon',
          img: '/img/sponsors/neon.png',
          url: 'https://neon.com',
        },
      },
    ])
  })
})

describe('mergeExtraSponsors', () => {
  it('prepends extras onto an empty wall', () => {
    const out = mergeExtraSponsors(empty())
    expect(out.gold).toEqual([
      {
        name: 'Neon',
        img: '/img/sponsors/neon.png',
        url: 'https://neon.com',
      },
    ])
    expect(out.platinum).toEqual([])
    expect(out.specialThanks).toEqual([])
  })

  it('prepends extras ahead of existing GitHub-derived sponsors in the same tier', () => {
    const out = mergeExtraSponsors({
      ...empty(),
      gold: [
        { name: 'Workleap', img: 'x', url: 'https://github.com/gsoft-inc' },
      ],
    })
    expect(out.gold.map((s) => s.name)).toEqual(['Neon', 'Workleap'])
  })

  it('does not duplicate when the extra is already in the GitHub-derived list', () => {
    const neon = {
      name: 'Neon',
      img: 'https://avatars.githubusercontent.com/u/77690634?v=4',
      url: 'https://github.com/neondatabase',
    }
    const out = mergeExtraSponsors({ ...empty(), gold: [neon] })
    expect(out.gold).toEqual([neon])
  })

  it('does not duplicate when the extra is already present in another tier', () => {
    const neon = {
      name: 'Neon',
      img: 'x',
      url: 'https://neon.com',
    }
    const out = mergeExtraSponsors({ ...empty(), backers: [neon] })
    expect(out.backers).toEqual([neon])
    expect(out.gold).toEqual([])
  })

  it('is idempotent', () => {
    const once = mergeExtraSponsors(empty())
    const twice = mergeExtraSponsors(once)
    expect(twice).toEqual(once)
  })

  it('does not mutate the input', () => {
    const input = empty()
    mergeExtraSponsors(input)
    expect(input.gold).toEqual([])
  })
})

describe('isGitHubDerivedEmpty', () => {
  it('is true for an all-empty wall and for extras-only', () => {
    expect(isGitHubDerivedEmpty(empty())).toBe(true)
    expect(isGitHubDerivedEmpty(mergeExtraSponsors(empty()))).toBe(true)
  })

  it('is false when any GitHub-derived sponsor remains', () => {
    expect(
      isGitHubDerivedEmpty({
        ...empty(),
        platinum: [{ name: 'A', img: 'x', url: 'y' }],
      }),
    ).toBe(false)
    expect(
      isGitHubDerivedEmpty(
        mergeExtraSponsors({
          ...empty(),
          specialThanks: [
            {
              name: 'VoidZero',
              img: 'x',
              url: 'https://github.com/voidzero-dev',
            },
          ],
        }),
      ),
    ).toBe(false)
  })
})
