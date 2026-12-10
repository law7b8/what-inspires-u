<!-- BANNER: export a 1280x640 banner to docs/media/banner.png, then uncomment -->
<!-- <p align="center"><img src="docs/media/banner.png" alt="what inspires u?" width="100%"></p> -->

<h1 align="center">what inspires u?</h1>

<p align="center">
  A visual and audio moodboard for the thing you want to make next.<br>
  Pull in images and songs from Pinterest, Google, YouTube and Spotify, dump them all on one page,<br>
  and keep it as the abstract your finished work draws from.
</p>

<p align="center">
  <a href="LIVE_URL_HERE"><b>▶ Live site</b></a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#features">Features</a> ·
  <a href="#how-its-built">How it's built</a> ·
  <a href="#run-it-locally">Run it locally</a>
</p>

<p align="center">
  <img alt="React" src="https://img.shields.io/badge/React_18-000?logo=react&logoColor=61DAFB">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-000?logo=vite&logoColor=FFD62E">
  <img alt="GSAP" src="https://img.shields.io/badge/GSAP-000?logo=greensock&logoColor=88CE02">
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-000?logo=supabase&logoColor=3ECF8E">
  <img alt="Netlify" src="https://img.shields.io/badge/Netlify-000?logo=netlify&logoColor=00C7B7">
</p>

<!-- DEMO GIF: record a ~10s loop (add an img → add an mp3 → open a window → press h), save as docs/media/demo.gif, then uncomment -->
<!-- <p align="center"><img src="docs/media/demo.gif" alt="demo" width="100%"></p> -->

## How it works

1. **Collect.** Open the **+** menu and add what you found: an image (drag a file in or paste an image link) or a track (paste a YouTube, SoundCloud or Spotify link).
2. **Dump it on the page.** Drag each one out and drop it anywhere. It becomes a file on your board, alongside everything else you've collected.
3. **Open anything.** Click a file to open it in its own window: the full image with its notes, or a real player for the track.
4. **Capture it.** Press `h` to hide the menus, then screenshot the page as the abstract for your project.

## Features

| # | Feature | What it does |
|---|---|---|
| 01 | **+ menu** | A PS3-style menu (arrow keys, scroll wheel, Enter) with slide-out sheets for adding images and tracks. |
| 02 | **post img** | Drag in an image file or paste an image link, give it a name and optional context notes. |
| 03 | **post mp3** | Paste a YouTube, SoundCloud or Spotify link. The artist, title and cover are looked up through each service's oEmbed endpoint, with no API keys, and turned into a Finder-style `.mp3` file. |
| 04 | **Drag to place** | Press and hold to drag the file preview anywhere on the page and drop it there. |
| 05 | **File windows** | Click a file to open a retro window. It grows from the file's position, can be dragged and resized from any edge, and plays a real embed at the video's true aspect ratio. |
| 06 | **Hide the UI** | Press `h` to hide every overlay and get a clean screenshot of your board. |
| 07 | **The scene** | An intro that resolves from black and blur, a glowing PS3 wave background on `<canvas>`, and a 3D CD case that flies apart as you scroll. |
| 08 | **Community feed** | A feed of shared posts with comments, search and sorting. *Currently offline while its database is being restored.* |

> **Status:** boards live in the page for now, so they're cleared on reload. Screenshot your board to keep it. Saving boards is next on the list.

<!-- SCREENSHOTS: drop 3 stills into docs/media/ and uncomment -->
<!--
<p align="center">
  <img src="docs/media/shot-board.png" width="32%">
  <img src="docs/media/shot-window.png" width="32%">
  <img src="docs/media/shot-menu.png" width="32%">
</p>
-->

## How it's built

```
src/
├── App.jsx                  routing + global layers (intro, background, HUD)
├── components/
│   ├── IntroOverlay/        fade-in-from-blur veil
│   ├── PS3Background/       canvas wave/particle renderer
│   ├── HudControls/         "h" toggles html[data-hud-hidden]
│   └── Hero/                + menu, img/mp3 sheets, board files, file windows, CD case
├── context/PostsContext.jsx Supabase-backed post state (community feed)
├── pages/                   Home · CreatePost · PostPage
├── styles/tokens.css        design tokens (colours, wave palette)
└── utils/trackLookup.js     YouTube / SoundCloud / Spotify oEmbed lookup
```

**Stack:** React 18 · React Router 7 · Vite · GSAP + ScrollTrigger · Lenis · Supabase (Postgres) · Netlify

### Notes on the harder parts
- **Smooth dragging without React re-renders.** Board files, the drag ghost and window drag/resize write directly to `element.style` on every pointer move. That keeps them at full frame rate instead of re-rendering React on every move.
- **Escaping a transformed ancestor.** The drag ghost is portaled into `document.body`. Otherwise the `will-change: transform` on the + menu's sheet would trap a `position: fixed` element inside the sheet.
- **Embeds at their true ratio.** oEmbed returns the embed's native width and height. The window keeps that ratio when present and falls back to a fixed size when a service reports something unusable, like SoundCloud's `"100%"`.
- **The UI toggle is decoupled.** `HudControls` only flips an attribute on `<html>`. Each component hides itself through its own `:global(html[data-hud-hidden])` rule, so nothing reaches into components it doesn't own.
- **Reduced motion.** Every GSAP animation checks `prefers-reduced-motion` and falls back to a static layout.

## Run it locally

```bash
git clone https://github.com/law7b8/what-inspires-u.git
cd what-inspires-u
npm ci
npm run dev
```

| Script | |
|---|---|
| `npm run dev` | dev server with HMR |
| `npm run build` | production build to `dist/` |
| `npm run preview` | serve the production build locally |

The community feed's Supabase client lives in `src/supabaseClient.js`. To point it at your own project, create `Posts` and `Comments` tables, turn on Row Level Security, and swap in your project's URL and anon key.

## Deploy

Deploys are configured in `netlify.toml` (build with `npm run build`, publish `dist/`, Node 22). It also has an SPA fallback so direct links like `/post/:id` load correctly. Every pull request runs CI (install, build, security audit) before it can merge, and every merge to `main` deploys automatically.

<p align="center"><sub>made by law · <a href="https://github.com/law7b8">@law7b8</a></sub></p>
