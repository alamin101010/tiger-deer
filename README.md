# Kinematics Interception Simulator (KIS / Tiger-Deer)

Interactive 2D physics simulation of the classic **"Tiger chasing a Deer"** kinematics problem from the Bangladesh NCTB **SSC Physics** curriculum, built for 10 Minute School's Origin Labs Innovation Division.

> **For LLM agents: read [`CONTEXT.md`](./CONTEXT.md) first.** It is the single source of truth — physics model, file structure, i18n, design tokens, and common-task map. This README is the human/agent quick-start.

## What it does

- Students set physics parameters with sliders (initial gap, deer velocity, tiger acceleration).
- A real-time 2D savanna animation plays out the chase (always ≤ 10 s of real time) with animated GIF sprites, dust particles, and a **chase camera** that zooms with the gap and pans across a scrolling background so the catch converges smoothly on-screen.
- A KaTeX-rendered, step-by-step math solution card explains the quadratic derivation, discriminant, the tiger's top-speed and endurance limits, and the final catch time/distance.
- A guided onboarding tour (react-joyride) runs on first visit.
- Fully bilingual: **Bengali (default)** and English, with Bengali numeral formatting.

## Quick start

```bash
npm install
npm run dev        # Vite dev server (port 3000 by default)
npm run build      # tsc + vite build
npm run preview    # preview the production build
```

## Stack

React 18 + TypeScript + Vite 6 · Tailwind CSS v4 · shadcn/ui · framer-motion · recharts · KaTeX · i18next · react-joyride · wouter · @tanstack/react-query

## Repo map

| Path | Purpose |
|---|---|
| `CONTEXT.md` | **LLM context doc — read this first** |
| `APP_FEATURES.md` / `Design.md` | Feature walkthrough and design system docs |
| `src/pages/Home.tsx` | Main page — all simulation logic, animation loop, chase camera, solution card (~800 lines) |
| `src/locales/{en,bn}/translation.json` | Bilingual strings (must stay in sync) |
| `src/i18n/index.ts` | i18next setup; language persisted in `localStorage['kis-lang']` |
| `src/lib/format.ts` | Number formatting incl. Bengali digits |
| `public/*.gif` | Tiger / deer animated sprites (keep filenames as-is) |

## Key conventions

- **Bengali is the default language** (fallback is `bn`, not `en`).
- Auto-play on every param change (intentional live-feedback UX).
- Physics constants live at module scope in `Home.tsx`: tiger top speed `V_TIGER_MAX = 25` m/s, endurance `S_TIGER_MAX = 500` m.
- Playback always completes in ≤ 10 s of real time via `timeScale = max(simMaxTime / 10, 1)`.
- Tailwind v4 (`@import "tailwindcss"` in `index.css`) — do **not** add a `tailwind.config.js`.
- GIF filenames contain spaces/parentheses; don't rename without updating `src=` in `Home.tsx`.

## License / ownership

10 Minute School — Origin Labs Innovation Division. Internal project, not published.