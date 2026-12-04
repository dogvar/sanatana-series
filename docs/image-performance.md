# Image performance and integrity

## Inventory and delivery

Audited 1 December 2026. `pnpm images:audit` found 294 public image assets: 266 raster files and 28 SVGs. The full image tree is 76.45 MiB including the two new responsive variants (76.33 MiB raster, 0.12 MiB SVG). The 266 raster files are 204 WebP (46.09 MiB, including variants), 56 JPEG (17.80 MiB), and 6 PNG (12.44 MiB); there are no AVIF files. The working tree excluding `.git` and `node_modules` is about 109.0 MiB.

The largest images are the six existing PNG illustrations (1.4–3.2 MiB each), followed by several Utpanna and Gita JPEGs around 0.7–0.8 MiB. They were not recompressed while story artwork is under editorial revision. One exact duplicate group exists: `images/ram-navami-index.webp` and `images/vijayadashami-dussehra-index.webp`; it is recorded and retained pending editorial review.

Before this change, the 89 root HTML pages contained four `srcset` attributes, 345 native lazy-load attributes and 243 explicit width/height pairs. The homepage backdrop was a CSS background. It now has responsive `picture` sources; homepage lead banners defer images with native lazy loading. No image framework was added to the browser.

Live HTTP checks returned 200 for the homepage, homepage backdrop, Utpanna hero and shared CSS. GitHub Pages returned `Cache-Control: max-age=600` for these responses. The observed Utpanna/Mura, Utpanna battle and Gita Vishvarupa JPEG files lack the JPEG end marker despite successful HTTP delivery. Their exact hashes are documented in the integrity allowlist while Claude prepares replacement art. The scan does not declare them valid content.

## Current scope

The homepage riverfront backdrop is the first Largest Contentful Paint image. It was previously a CSS background, which Lighthouse reported as discoverable only after CSS parsing. The homepage now preloads a responsive source set and renders it as a decorative `<picture>`. The generator is deliberately limited to this site-wide backdrop; guide illustrations remain editorial assets and are not rewritten by the optimizer.

Run the local derivative generator with Node 20.9 or later:

```sh
pnpm install --frozen-lockfile
pnpm images:audit
pnpm images:optimize
pnpm images:check
```

The source master remains under `images/`; derivatives are stored separately under `images/optimized/`. The browser selects among 768, 1280 and 1764 pixel sources using viewport and device pixel ratio. The full source remains available as the fallback. No optimizer runs during Pages deployment.

## Integrity and automation

`pnpm images:check` scans JPEG, PNG, GIF and WebP container headers, end markers and byte lengths, then validates manifest source hashes, output hashes, formats and dimensions. Three exact SHA-256 baselines are temporarily allowlisted because the corresponding Utpanna battle images and Gita Vishvarupa artwork are awaiting editorial replacement. If Claude replaces an image with a complete file, its warning clears automatically; a different still-broken file fails the check. This exception does not approve the current broken images for publication.

The existing PR validation workflow installs the pinned image tooling, runs the approved manifest optimizer, checks integrity, and fails if the generated derivatives or manifest are stale or uncommitted. It never writes commits or deploys generated content. Only assets explicitly listed in `scripts/image-optimization-manifest.json` are optimized, preventing silent processing of unpublished guides and unused widths. The current manifest contains only the general homepage backdrop; all festival story artwork remains outside its scope while Claude updates it.

The Sharp CLI dependency is development-only; no image JavaScript is sent to site visitors. Its pinned version supports the repository's Node 24 workflow and provides the responsive WebP output path. See the [official Sharp installation documentation](https://sharp.pixelplumbing.com/install/).

## Lighthouse baseline

One mobile Lighthouse run per guide was recorded on 1 December 2026 using Lighthouse 13.6.0 with simulated mobile network and CPU throttling. These single runs are directional, not stable production SLAs.

| Page | Performance | FCP | LCP | Speed Index | TBT | CLS | Total transfer | Image transfer |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Homepage, initial run | 73 | 2.0 s | 7.2 s | 2.4 s | 120 ms | 0 | 4.08 MB | 3.68 MB |
| Utpanna Ekadashi | 48 | 1.2 s | 6.4 s | 3.4 s | 2,420 ms | 0 | 3.44 MB | 3.15 MB |
| Dev Deepavali | 87 | 1.0 s | 2.5 s | 1.4 s | 410 ms | 0 | 0.66 MB | 0.44 MB |
| Subrahmanya Sashti | 61 | 3.1 s | 7.1 s | 6.2 s | 230 ms | 0.00035 | 1.46 MB | 1.16 MB |
| Gita Jayanti | 89 | 2.2 s | 2.2 s | 7.7 s | 60 ms | 0.0012 | 2.12 MB | 1.82 MB |

The initial homepage mobile viewport requested 10 image resources totaling about 3.68 MB, plus 7 font requests totaling about 388 KB. LCP was the CSS background `.hero-scene` image at about 298 KB. All tests are local or read-only; the live website was not changed by this optimization branch.

## Matched homepage comparison

Three cold-cache mobile Lighthouse runs were taken against the unchanged parent commit and the optimized local branch with the same Chrome build and Lighthouse 13.6.0. Values below are medians. Network simulation, CPU throttling and viewport were identical. Lighthouse results still vary between runs, so these numbers describe this local comparison rather than a production guarantee.

| Metric | Before | After | Change |
| --- | ---: | ---: | ---: |
| Performance score | 72 | 81 | +9 points |
| FCP | 2.81 s | 2.14 s | 24% faster |
| LCP | 8.41 s | 4.66 s | 45% faster |
| Speed Index | 4.03 s | 2.43 s | 40% faster |
| TBT | 0 ms | 0 ms | unchanged |
| CLS | 0.00026 | 0 | lower |
| Total transfer | 4.12 MB | 3.90 MB | 5.4% less |
| Hero image transfer | 298 KB | 76 KB | 75% less |

After the final quality-84 generation, the 768-pixel mobile hero is 73.7 KiB and the 1280-pixel hero is 138.0 KiB. Lighthouse confirmed responsive source selection. The reserved height on the existing featured-guide card reduced desktop CLS from 0.128 in the initial sample to 0.0015. Two of three final mobile runs had CLS 0; one still showed 0.185 from the Google font swap inside that card. Mobile and desktop screenshots are [here](image-performance/home-mobile-after.jpg) and [here](image-performance/home-desktop-after.jpg).

The mobile homepage still transfers about 3.90 MB, above the 500 KB preference, and median LCP remains 4.66 s versus the 2.5 s target. Most remaining bytes are illustrated guide cards and fonts. Story artwork stays untouched while Claude updates it; revisit per-card derivatives after those files settle. I left font loading and type treatment untouched; self-hosting or metric-matched fallback tuning should be reviewed separately because it could alter the intended typography.

## Other findings and limits

- `Cache-Control: max-age=600` is set on sampled GitHub Pages HTML, CSS and image responses.
- The site already uses native lazy loading widely and has no browser-side image library. Only the homepage lead banner images needed a lower priority hint.
- The six multi-megabyte PNGs and guide images above target remain review candidates, but are left untouched to protect original and story artwork.
- The exact duplicate pair was not removed; imagery should be reviewed before consolidating URLs.
- Mobile Chrome was measured and visually reviewed. Mobile Safari/WebKit was not run in this environment.
- No changes were made to guide copy, images, calendar data, full-screen viewers, video loading, font assets, or publication workflows beyond PR validation.
- `pnpm performance:test <local-url> --form-factor=mobile --only-categories=performance` runs pinned Lighthouse 13.6.0. Start a local preview first; repeat each profile at least three times and compare medians.

## Safe update flow

1. Keep high-quality source art in its existing source location.
2. Add only editorially approved assets and required widths to `scripts/image-optimization-manifest.json`.
3. Run `pnpm images:audit`, `pnpm images:optimize`, and `pnpm images:check`.
4. Visually review derivative files, then commit the manifest and derivatives in the same PR as the page update.
5. Existing PR validation regenerates outputs and requires the results to be committed. It does not publish or commit generated files itself.

This process keeps source masters intact, is deterministic and idempotent, creates only listed sizes, and does not create an automatic commit loop. GitHub Pages will deliver committed optimized assets through its existing setup after an approved merge; this branch creates no new deployment workflow.
