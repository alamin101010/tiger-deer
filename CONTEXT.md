# Kinematics Interception Simulator — LLM Context Document

> **Purpose**: This file is a single-source-of-truth context document for any LLM assistant working on this codebase. Read this first before touching any code.

---

## 1. Project Identity

| Field | Value |
|---|---|
| **Project Name** | Kinematics Interception Simulator |
| **Short Name** | KIS / tiger-deer |
| **Version** | 1.0.0 |
| **Owner** | 10 Minute School — Origin Labs Innovation Division |
| **Target Audience** | Bangladeshi SSC (Secondary School Certificate) physics students & educators |
| **Curriculum** | Bangladesh NCTB (National Curriculum and Textbook Board) SSC Physics |
| **Default Language** | Bengali (bn) — falls back to English (en) |
| **Estimated Completion Time** | ~5 minutes per session |

### Branding Aliases (all refer to the same app)
- Tiger vs. Deer: Physics Simulator
- বাঘ ও হরিণের দৌড়: গতির সিমুলেটর
- The Great Chase: SSC Kinematics
- SSC Physics: Tiger-Deer Problem Solver

---

## 2. What the App Does

This is an **interactive physics simulation** of the classic "Tiger chasing a Deer" kinematics problem taught in the NCTB SSC curriculum. Students can:

1. **Set physics parameters** via sliders (initial gap, deer velocity, tiger acceleration).
2. **Watch a real-time 2D animation** of the chase on a savanna scene with animated GIF sprites, dust particles, and acacia trees. The chase always finishes within 10 seconds of real time.
3. **See the outcome** — a caught/escaped banner. The tiger escapes if the deer is too fast (≥ 25 m/s) or the chase would exceed 500 m.
4. **Walk through the step-by-step mathematical solution** rendered in KaTeX, including the quadratic derivation, discriminant, the tiger's top-speed limit, and the final catch time/distance.
5. **Open the welcome guide modal** (first visit only, stored in localStorage) — feature highlights + clickable physics presets.

---

## 3. Core Physics & Math

### Entities
| Entity | Motion Type | Color |
|---|---|---|
| Tiger (বাঘ) | Uniformly accelerated from rest | Red (`#E8001D`) |
| Deer (হরিণ) | Constant velocity | Green (`#1CAB55`) |

### Parameters (user-controlled)
| Symbol | Name | Range | Default |
|---|---|---|---|
| `s0` | Initial gap between them | 0 – 300 m | 150 m |
| `v` | Deer constant velocity | 5 – 40 m/s | 15 m/s |
| `a` | Tiger uniform acceleration | 0.5 – 10 m/s² | 4 m/s² |

### Fixed Physical Limits (constants in `Home.tsx`)
| Symbol | Name | Value |
|---|---|---|
| `V_TIGER_MAX` | Tiger top sprint speed | 25 m/s (~90 km/h) |
| `S_TIGER_MAX` | Tiger max chase distance (endurance) | 500 m |

### Position Equations (two-phase tiger motion)
```
Deer position:   s_deer(t) = s0 + v * t
Tiger position:  while accelerating (t <= t_a):
                     s_tiger(t) = 0.5 * a * t²
                  after reaching top speed (t > t_a):
                     s_tiger(t) = s_a + V_TIGER_MAX * (t - t_a)
                  where t_a = V_TIGER_MAX / a  and  s_a = 0.5 * a * t_a²
```

### Interception Calculation
Setting `s_tiger = s0 + s_deer` yields the idealized uniform-acceleration quadratic:
```
0.5 * a * T² - v * T - s0 = 0
```

Discriminant (always positive for positive inputs):
```
D = v² + 2 * a * s0
```

Idealized catch time (ignoring speed cap):
```
T_uniform = (v + sqrt(D)) / a
```

**Realistic two-phase catch time**:
1. If `v >= V_TIGER_MAX` → **never caught** (`escapeReason = 'tooFast'`).
2. If `T_uniform <= t_a` → catch happens during acceleration: `t_catch = T_uniform`, `s_catch = 0.5 * a * T_uniform²`.
3. Otherwise the tiger reaches top speed first, then catches during the constant-speed phase:
```
t_catch = (s0 + V_TIGER_MAX² / (2a)) / (V_TIGER_MAX - v)
s_catch = s0 + v * t_catch
```

**Endurance check**: `caught` requires `t_catch <= 60s && s_catch <= S_TIGER_MAX`. If the chase distance would exceed 500 m, the deer escapes (`escapeReason = 'tooFar'`). In the animation, the tiger stops at 500 m when it escapes.

### Outcomes
- **Caught** (`caught = true`): Tiger reaches deer within its speed/endurance limits. Banner: red "ধরা পড়েছে!" / "Caught!"
- **Escaped** (`caught = false`): Deer too fast (`v >= V_TIGER_MAX`) or chase distance exceeds 500 m. Banner: green "বেঁচে গেল!" / "Escaped!"

### Playback
The simulation always finishes in **≤ 10 seconds of real time** — physics time advances at `timeScale = max(simMaxTime / 10, 1)`. On parameter change the sim auto-resets and replays.

---

## 4. Tech Stack

| Layer | Technology |
|---|---|
| Framework | React 18 + TypeScript + Vite 6 |
| Routing | `wouter` (lightweight client-side router) |
| Styling | Tailwind CSS v4 + `tw-animate-css` |
| Component Library | shadcn/ui (Radix UI primitives + class-variance-authority) |
| Animation | `framer-motion` (`useAnimationFrame` for 60fps physics loop) |
| Charts | `recharts` (LineChart for s-t graph) |
| Math Rendering | KaTeX via `react-katex` (`InlineMath` + `BlockMath`) |
| Internationalization | `i18next` + `react-i18next` |
| Onboarding Guide | Custom framer-motion modal (replaces react-joyride) |
| Icons | `lucide-react` + `react-icons` |
| State/Server | `@tanstack/react-query` (QueryClientProvider, no server calls) |
| Build | Vite + `@vitejs/plugin-react` |
| Type Check | TypeScript 5.7 |

---

## 5. File Structure

```
Kinematics-Interception-Simulator/
├── index.html                    # HTML entry with SEO meta tags, Google Fonts
├── package.json
├── vite.config.ts
├── tsconfig.json
├── components.json               # shadcn/ui config
├── APP_FEATURES.md               # Feature walkthrough documentation
├── Design.md                     # Design system documentation
├── CONTEXT.md                    # THIS FILE — LLM context
│
├── public/
│   ├── ezgif.com-animated-gif-maker (1).gif   # Tiger sprite (running animated GIF)
│   ├── ezgif.com-animated-gif-maker.gif        # Deer sprite (running animated GIF)
│   └── favicon.svg
│
└── src/
    ├── main.tsx                  # Entry: mounts App, imports i18n
    ├── App.tsx                   # Root: QueryClient, TooltipProvider, WouterRouter, DocumentMeta
    ├── index.css                 # Design system: CSS variables, Tailwind theme, utility classes
    │
    ├── i18n/
    │   └── index.ts              # i18next setup, language persistence in localStorage
    │
    ├── locales/
    │   ├── en/translation.json   # English strings
    │   └── bn/translation.json   # Bengali strings (Unicode, with Bengali numerals)
    │
    ├── lib/
    │   ├── format.ts             # formatNumber(), toLocaleDigits() — Bengali numeral conversion
    │   └── utils.ts              # cn() Tailwind merge helper
    │
    ├── hooks/
    │   ├── use-mobile.tsx        # useIsMobile() hook (breakpoint: 768px)
    │   └── use-toast.ts          # Toast notification hook
    │
    ├── components/
    │   ├── DocumentMeta.tsx      # Sets document.title + og/twitter meta tags reactively
    │   ├── LanguageToggle.tsx    # EN/BN pill toggle button
    │   └── ui/                   # shadcn/ui components (button, card, slider, switch, badge, etc.)
    │
    └── pages/
        ├── Home.tsx              # *** MAIN PAGE — all simulation logic lives here (~808 lines) ***
        └── not-found.tsx         # 404 fallback page
```

---

## 6. Design System (Brand Tokens)

Defined in `src/index.css` as CSS custom properties:

### Brand Colors
| Token | Value | Usage |
|---|---|---|
| `--ten-red` / `#E8001D` | 10 Minute School brand red | Tiger, active controls, error states, hover borders |
| `--success` / `#1CAB55` | Action green | Deer, success states, primary CTA buttons |
| `--ten-ink` / `#111827` | Near-black | Body text |
| `--info` / `#274FE3` | Info blue | Informational elements |

### Typography
- **Latin/UI font**: `Inter` (Google Fonts, weights 400–800)
- **Bengali font**: `Hind Siliguri` → `Noto Sans Bengali` → `Anek Bangla` fallbacks
- `.bn` CSS class switches any element to Bengali font stack

### Key Utility Classes
| Class | Description |
|---|---|
| `.ten-card` | Standard card: gray-50 bg, gray-200 border, r-xl radius, hover lifts + red border glow |
| `.btn-primary-10ms` | Green primary CTA button with hover lift |
| `.bn` | Bengali font family + 1.5 line-height + slight letter spacing |

### Radii Tokens
`--r-xs: 4px`, `--r-sm: 8px`, `--r-md: 12px`, `--r-lg: 16px`, `--r-xl: 24px`, `--r-pill: 1000px`

---

## 7. Internationalization (i18n)

### Setup (`src/i18n/index.ts`)
- Default language: **Bengali (`bn`)** — read from `localStorage['kis-lang']` or falls back to `bn`
- Language persisted in `localStorage` key `kis-lang`
- `document.documentElement.lang` updated on every language change

### Languages
| Code | Label | Numeral Style |
|---|---|---|
| `bn` | বাংলা (Bengali) | Bengali Unicode digits: ০১২৩৪৫৬৭৮৯ |
| `en` | English | Standard Arabic digits |

### Number Formatting (`src/lib/format.ts`)
- `formatNumber(value, lang, decimals?)` — returns a localized string; converts digits to Bengali if `lang.startsWith('bn')`
- `toLocaleDigits(value, lang)` — converts only digit characters in an existing string
- In `Home.tsx`, `fmt` is a shorthand: `const fmt = (n, decimals=0) => formatNumber(n, lang, decimals)`

### Translation Key Groups
| Group | Keys cover |
|---|---|
| `meta` | SEO page title & description |
| `header` | App title, subtitle, estimated time badge |
| `badges` | Tiger / Deer entity badge labels |
| `simulation` | Play/pause labels, running indicator, caught/escaped banners, sprite alt text |
| `params` | Control panel slider labels |
| `report` | Report card row labels and outcome text |
| `chart` | s-t graph title and legend labels |
| `solution` | Math solver card: problem statement, all equation context strings, result analysis |
| `guide` | Welcome guide modal: title, feature cards, presets, CTA |
| `notFound` | 404 page text |

---

## 8. Main Page Architecture (`src/pages/Home.tsx` — ~700 lines)

All simulation logic lives in this single component. There are no separate hooks files for the physics.

### React State
```typescript
s0: number          // Initial gap (m), default 150
v: number           // Deer velocity (m/s), default 15
a: number           // Tiger acceleration (m/s²), default 4

isPlaying: boolean       // Is the animation loop running?
currentTime: number      // Current elapsed simulation time (s)
showSolution: boolean    // Show the KaTeX math solution card?
showGuide: boolean       // Is the welcome guide modal open?
containerWidth: number   // Pixel width of simulation canvas (ResizeObserver)
```

### Fixed Limits (module constants)
```typescript
V_TIGER_MAX = 25  // m/s — tiger top sprint speed
S_TIGER_MAX = 500 // m — tiger max chase distance (endurance)
```

### Core Computed Math Object (`useMemo → math`)
Recomputes on any physics param change:
```typescript
math.discriminant // D = v² + 2 * a * s0
math.t_acc        // time for tiger to reach V_TIGER_MAX (= 25 / a)
math.s_acc        // distance covered during acceleration (= 0.5 * a * t_acc²)
math.t_uniform    // idealized catch time = (v + sqrt(D)) / a  (ignoring speed cap)
math.total_time   // real catch time (accel or constant-speed phase)
math.capture_dist // real catch distance
math.caught       // boolean: false if v >= V_TIGER_MAX or capture_dist > S_TIGER_MAX
math.catchPhase   // 'accel' | 'const' — which phase the catch happens in
math.escapeReason // 'tooFast' | 'tooFar' | null
```

### Animation Loop (`useAnimationFrame`)
- Framer-motion `useAnimationFrame` runs at ~60fps
- Advances `currentTime` by `delta * timeScale`, where `timeScale = max(simMaxTime / 10, 1)` so the sim always completes within 10 seconds of real time
- Auto-stops when time exceeds `simMaxTime`; then sets `showSolution = true`
- **Any slider change triggers auto-reset + auto-play** via a `useEffect` on all params

### Tiger Position (two-phase motion, `tigerPos(t)` helper)
```
t <= t_acc  →  0.5 * a * t²
t >  t_acc  →  s_acc + V_TIGER_MAX * (t - t_acc)   [capped at S_TIGER_MAX]
```

### Responsive Pixel Scaling
```typescript
leftMargin = containerWidth < 768 ? 60 : 240  // Space for tiger at 0m
usableWidth = containerWidth - leftMargin - rightMargin (20px)
scale = usableWidth / maxPhysicsDist
getX(physicsPos) = leftMargin + (physicsPos * scale)
```

### UI Layout (12-column grid on desktop, stacked on mobile)
| Columns | Content |
|---|---|
| col-span-8 (right) | Simulation canvas + controls (mobile: sim first, controls below) |
| col-span-4 (left) | Parameter sliders + small "View solution" button |
| Full width (below grid) | KaTeX math solution card (AnimatePresence) |

### Tour Target IDs
| ID | Section |
|---|---|
| `#tour-simulation` | 2D animation canvas card |
| `#tour-controls` | Parameter sliders card |
| `#solution-section` | KaTeX math solution card |

### Internal Sub-components (bottom of Home.tsx)
- **`ControlSlider`** — Labeled Radix slider. Props: `label, value, unit, min, max, step, onChange, color, isFloat, lang, bn`
- **`FreezableGif`** — Freezes animated GIF sprites on a canvas when paused / at catch.

---

## 9. Simulation Canvas Visual Details

The canvas is a styled `div` (`h-56 md:h-80`, class `overflow-hidden`) containing layered absolute-positioned elements:

| Layer (bottom to top) | Element |
|---|---|
| Background | Dark savanna gradient: `#0d0a05` → `#4a3510` |
| Distant trees | SVG silhouettes (hardcoded positions, static) |
| Ground | Brown gradient strip, `h-12 md:h-20` at bottom |
| Dry grass tufts | SVG strokes at fixed X positions |
| Tiger dust cloud | `motion.div` pulsing opacity/scaleX while `isPlaying` |
| Deer dust cloud | `motion.div` pulsing while `isPlaying` |
| Tiger sprite | `<img>` GIF, positioned via `getX(tigerCurrentPos)`, offset `-translate-x-full` |
| Deer sprite | `<img>` GIF, positioned via `getX(deerCurrentPos)`, offset `-translate-x-[80%]` |
| Timer overlay | Top-left: `bg-black/60 backdrop-blur-xl`, monospace digits |
| Status banner | Centered: "Caught!" (red) or "Escaped!" (green) via AnimatePresence |

---

## 10. Welcome Guide Modal (framer-motion)

- **localStorage key**: `kis-tour-seen`
- Opens 0.8 s after first page load (when key is absent); reopenable via a "Guide" button in the header
- Layout: red gradient header (title + subtitle + circular X close) → white body with a 2×2 feature card grid ("What can you do?") and a 2×2 preset grid → full-width red CTA button
- Preset cards apply physics parameters and auto-play:
  | Key | s0 | v | a | Outcome |
  |---|---|---|---|---|
  | `p1` Easy Catch | 100 | 10 | 5 | Caught |
  | `p2` Speedy Escape | 150 | 27 | 4 | Escaped (tooFast) |
  | `p3` Thriller Chase | 40 | 20 | 8 | Caught (~356 m) |
  | `p4` Endurance Test | 300 | 23 | 2 | Escaped (tooFar) |
- Closes via X, backdrop click, Escape key, CTA, or preset click; any close sets `kis-tour-seen = 'true'`
- Body scroll is locked while open (`document.body.style.overflow`)
- All strings are i18n keys under the `guide` group

---

## 11. Routing

| Path | Component | Notes |
|---|---|---|
| `/` | `Home` | Full simulator |
| `*` | `not-found` | 404 page |

Router: `wouter` with `base={import.meta.env.BASE_URL.replace(/\/$/, "")}` — supports subdirectory deployment on static hosts.

---

## 12. Key Patterns & Conventions

### Bengali font class
```tsx
const bn = lang.startsWith("bn") ? "bn" : "";
// Apply as: className={`text-lg font-bold ${bn}`}
```

### Localized numbers
```tsx
// For physics values shown in UI:
fmt(s0)          // → "350" or "৩৫০"
fmt(a, 1)        // → "4.0" or "৪.০"
// For the live timer string:
toLocaleDigits(currentTime.toFixed(2), lang)
```

### Auto-play on param change
```tsx
useEffect(() => {
  setCurrentTime(0);
  lastUpdate.current = null;
  setIsPlaying(true);       // Always auto-plays on param change
  setShowSolution(false);
}, [s0, v, a, delay, staminaEnabled, timeLimit]);
```

### KaTeX rendering
```tsx
import 'katex/dist/katex.min.css';          // Must import CSS once
import { InlineMath, BlockMath } from 'react-katex';

<InlineMath math="t" />
<BlockMath math={`s_{deer} = ${v}t`} />
```

### shadcn/ui path alias
All UI components import from `@/components/ui/*` where `@/` = `src/`.

### Tailwind v4 syntax
```css
/* index.css — NOT tailwind.config.js */
@import "tailwindcss";
@theme inline { --color-ten-red: var(--ten-red); }
```

---

## 13. SEO & Meta Tags

Set statically in `index.html` and dynamically updated by `DocumentMeta.tsx`:
- `document.title`
- `meta[name="description"]`
- `meta[property="og:title"]` / `meta[property="og:description"]`
- `meta[name="twitter:title"]` / `meta[name="twitter:description"]`

Updates fire on every `i18n.language` change.

---

## 14. Common Tasks — Where to Look

| Task | File | Location hint |
|---|---|---|
| Change default parameter values | `src/pages/Home.tsx` | `useState` calls near top (~line 23–25) |
| Change parameter slider ranges | `src/pages/Home.tsx` | `ControlSlider` calls (~line 472–475) |
| Change tiger limits (max speed / distance) | `src/pages/Home.tsx` | module constants `V_TIGER_MAX` / `S_TIGER_MAX` (~line 18) |
| Fix/update core math formulas | `src/pages/Home.tsx` | `useMemo` starting ~line 108 |
| Add/change a translation string | `src/locales/en/translation.json` + `src/locales/bn/translation.json` | Both files must stay in sync |
| Add a new language | `src/i18n/index.ts` + new locale JSON | Add to `resources` object |
| Change brand colors | `src/index.css` | `:root` block ~line 57 |
| Update animated sprites | `public/` | Replace GIF files; keep filenames or update `src=` in `Home.tsx` |
| Add a guide feature card or preset | `src/pages/Home.tsx` | `guideFeatures` / `PRESETS` near top; strings in both locale files |
| Modify the math solver UI | `src/pages/Home.tsx` | Solution card section ~line 480 |
| Modify simulation canvas | `src/pages/Home.tsx` | Canvas `div` ~line 318 |

---

## 15. Known Constraints & Notes

- **Single-page app, no backend**: No API calls. localStorage used only for language (`kis-lang`) and tour flag (`kis-tour-seen`).
- **Bengali is the default language**: Fallback is also `bn`, not `en`. New users see Bengali first.
- **Auto-play on every param change**: Any slider move resets and replays — intentional UX for live feedback.
- **Only positive quadratic root used**: Physics requires `t > 0`, so only `T = (v + sqrt(D)) / a` is taken.
- **GIF filenames contain spaces and parentheses**: `public/ezgif.com-animated-gif-maker (1).gif` — do not rename without updating the `src=` attributes in `Home.tsx`.
- **Tailwind CSS v4**: Uses `@import "tailwindcss"` and `@theme inline {}` — NOT the v3 `tailwind.config.js` approach. Do not add a `tailwind.config.js`.
- **No dark mode in the UI**: Tokens and `@custom-variant dark` exist in CSS for shadcn compatibility, but no dark-mode toggle is implemented.
- **Escape sim runs to 60 s of physics time**: When the deer escapes, the sim plays up to 60 s (compressed into 10 s of real time) before showing "Escaped!" — the tiger stops at its 500 m endurance limit.
