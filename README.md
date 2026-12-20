# Yoav Dory - Portfolio

Single-page portfolio and CV after Sen Zheng's 3D résumé: a 3D relief of my photo on a white
stage, the camera moving around it as you scroll, stickers that change with each CV entry, a
right-hand timeline, a pinned sideways projects gallery and a dark project window. Vite + React +
TypeScript, three.js with postprocessing, Lenis, Tailwind CSS v4. Static output with prerendered
HTML.

The layout and motion follow [sen-3d-resume](https://github.com/dayinji/sen-3d-resume) (MIT); see
`THIRD_PARTY_NOTICES.md`. All text, projects and the photo are my own.

## Run

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5173.

## Build

```bash
npm run build
```

This type-checks, builds the client, renders the app to HTML (`scripts/prerender.mjs`, so search
engines, link previews and no-JS visitors get the full page), and writes `robots.txt` and
`sitemap.xml`. Preview the result with `npm run preview`.

Optionally set the public URL (canonical, Open Graph, sitemap) via the environment or a local `.env` (see `.env.example`; defaults to the URL below):

```
VITE_SITE_URL=https://yoavdory.pages.dev
```

## Deploy (free)

**Cloudflare Pages** (recommended; `public/_headers` sets caching and security headers there):

1. Push this folder to a GitHub repo.
2. Cloudflare dashboard > Workers & Pages > Create > **Pages** tab > Connect to Git (not "Workers").
3. Framework preset: none. Build command `npm run build`, output directory `dist`.
4. Environment variables: `VITE_SITE_URL` = the `*.pages.dev` URL (or your domain), and
   `NODE_VERSION` = `22` (Vite 8 needs Node 20.19+ or 22.12+).

Or without Git: `npm run build`, then `npx wrangler pages deploy dist --project-name yoavdory`.

**Vercel**: import the repo, framework "Vite", build `npm run build`, output `dist`, same
`VITE_SITE_URL` variable. (`_headers` is Cloudflare-only; Vercel ignores it.)

## Where to change things

| What | Where |
| --- | --- |
| Colours, type, spacing | the tokens at the top of `src/sen.css` (`--sn-accent` is the copper accent) |
| All text: about, CV rows, skills, links, email, LinkedIn | `src/content/site.ts` |
| Projects: copy, numbers, tints, media, gallery | `src/content/projects.ts` |
| Camera angle and stickers for each part of the page | `src/scene/plan.ts` (`STOPS`, `STICKERS`) |
| Sticker look (shapes, fonts, border) | `src/scene/stickers.ts` |
| Portrait cut-out | put a square photo at `scripts/yoav-source.webp`, run `python scripts/make-portrait.py scripts/yoav-source.webp` (needs Pillow + numpy). It writes `public/assets/yoav.webp`. |
| Portrait depth (the 3D relief) | `python scripts/depth/estimate.py public/assets/yoav.webp /tmp/yoav-depth <x0,y0,x1,y1 around the head>` with `DAV2_ONNX` pointing at a Depth Anything V2 Small ONNX file, then `python scripts/depth/pack.py /tmp/yoav-depth.npy`. Needs onnxruntime, numpy, Pillow and opencv-python. |
| Animated-film texture | from the repo root: `python scripts/style/mask.py`, then `python scripts/style/toon.py sat=0.98 lift=6 det=0.2 eye=1.3 delit=0.45 sr=0.3 ss=80`, then `python scripts/style/sculpt.py ska=3 skb=0 skl=9 sat=1.0 flat=0.3 nose=0.28`, then `python scripts/style/bleed.py` (carries the colours past the silhouette so no halo shows when the figure turns), and save `public/assets/yoav-toon.png` as `yoav-toon.webp` (quality 90). Needs opencv-python, numpy and Pillow. |
| CV PDF | `public/cv.pdf` |
| Screenshots | `node scripts/capture.mjs [glassbox] [eastwire]` (installed Chrome), then `python scripts/to-webp.py` > `public/media/<project>/` |
| Screen videos | `node scripts/record.mjs [permissionguard] [eastwire]` (Chrome, ffmpeg with libx264, `PYTHON=` a Python with Pillow) > `public/media/<project>/loop.mp4` + `poster.webp`. A missing video falls back to its poster. |
| Open Graph image | edit `scripts/og.html`, run `node scripts/og.mjs` > `public/og.jpg` |

## How it works

- `src/scene/stage.ts`: one three.js scene. The photo is a 360-segment plane pushed out by the
  depth map (decoded on the CPU from a 16-bit PNG), drawn with a small shader that keeps the photo's
  own light and adds a gentle relight and rim, on a white gradient. Depth of field (focused on the
  face) and SMAA run through postprocessing. The camera eases between stops, holds at each one for
  part of the scroll, and follows the pointer a little. Stickers are canvas textures bent over the
  face and shirt; each set pops in with a small overshoot and peels off when the next one comes.
- `src/App.tsx`: one `requestAnimationFrame` loop drives Lenis and everything tied to scroll: the
  About fade and blur, the hero frame, the scroll progress handed to the stage, which sticker set
  is on, the glass rail behind the timeline, and the sideways projects gallery.
- `src/ui/`: the About text, the CV timeline (`Resume.tsx`), the projects gallery and project
  window (`Works.tsx`, a native `<dialog>`), and Contact.
- `src/scene/grain.ts`: the film grain, a few noise tiles shuffled about once a second.
- No WebGL2: the page shows the plain photo instead and everything else works.
- Reduced motion: no smooth scrolling, no sticker pop, no grain shuffle.

The old `scripts/verify.mjs` and `scripts/perf.mjs` were written for the previous layout and
look for its sections.

## Images, honestly

Every visual is one of four kinds, labelled in code comments (`src/content/projects.ts`):

1. **Real**: screenshots of the live glassbox and EastWire sites and the EastWire screen recording
   (captured with Playwright at 1440 and 390 px), the PermissionGuard terminal image from its repo,
   and the PermissionGuard video, a replay of real captured CLI output (`scripts/pg-terminal.html`;
   only the typing is added, the home path is shortened to `~`).
2. **Designed**: device frames, verbatim code excerpts (skipped lines shown as `...`), and SVG
   architecture diagrams drawn from each repo's real structure (`src/visuals/`).
3. **Generated**: CSS gradient meshes, grid and grain, used only as backgrounds.
4. **Derived**: the 3D figure is my real photo pushed out by an estimated depth map (no AI-made
   image), with a hand-tuned filter pass that smooths it toward an animated-film look; the stickers are drawn in code from my own CV facts.

glassbox's live demo runs on synthetic applicants; the page says so next to its screenshots. Its
numbers in the strip are the README's held-out test results on the public Home Credit data.

## Verification

With a preview server running (`npm run preview -- --port 4180`):

```bash
PYTHON=/path/to/python-with-pillow node scripts/verify.mjs http://localhost:4180
```

Writes `shots/` (gitignored): the intro at fixed times, stitched full pages and per-section shots at
320, 390 and 1440 px, a reduced-motion pass, the mobile menu, and each project scrolled in six steps.
(`perf.mjs` above covers runtime cost.) It fails loudly on sideways overflow, elements wider than the viewport, clipped text, text left
hidden after its reveal, more than 40vh of empty space, broken images and console errors. The `fast`
pass scrolls in big programmatic jumps with pauses (1280 and 390 px) and checks that numbers on
screen are final, nothing is hidden, no screen is near-black, the videos play, the portrait resolves
without a pointer, the intro shows a skip control, and menu links close the menu and land below the
header.
