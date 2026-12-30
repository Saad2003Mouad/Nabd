# Agent Skills & UI/Engineering Toolchain Compatibility Report

Last updated: 2026-12-30  
Repository scope: `apps/web` (Next.js `16.4.6`, React `19.3.1`, Tailwind CSS `4.3.5`), `services/api` (Next.js `16.4.6` Node runtime), `apps/mobile` (Expo `~58.1.1`, React Native `0.88.1`), `packages/design-tokens`, `packages/ui-web`, `packages/core`.

## 1. Installed & Audited Agent Skills (`.agents/skills/`)

Every skill below is checked at project level inside `.agents/skills/` (never installed blindly as a full repo dump), with license and security compliance verified:

| Skill | Source Repository | License | Purpose in NABD |
|---|---|---|---|
| `ui-ux-pro-max` | `nextlevelbuilder/ui-ux-pro-max-skill` | MIT | Visual direction, accessible color/contrast pairs (`WCAG AAA` medication/clinical alerts), responsive rules, chart semantics, RTL checks |
| `react-best-practices` | `vercel-labs/agent-skills` | MIT | Eliminating SSR/API waterfalls, bundle splitting, RSC serialization discipline, re-render optimization |
| `composition-patterns` | `vercel-labs/agent-skills` | MIT | Compound UI patterns and eliminating boolean-prop proliferation across portals |
| `web-design-guidelines` | `vercel-labs/agent-skills` | MIT | Accessible web interaction patterns, form labeling, focus management |
| `react-native-skills` | `vercel-labs/agent-skills` | MIT | React Native primitives, SafeArea, list/navigation patterns |
| `frontend-design` | `anthropics/skills` | Source-checked | Intentional domain-specific UI character without generic AI card-slop |
| `nabd-design-system` | Local NABD skill | Project | Existing NABD bilingual Arabic-first healthcare system constraints |
| `expo-overview`, `expo-project-structure`, `expo-router`, `expo-native-ui`, `expo-animation`, `expo-design-system`, `expo-data-fetching`, `expo-web-to-native` | `expo/skills` | MIT | Native Expo architecture, four-state screen loading (`loading`, `error`, `empty`, `content`), RTL/touch targets (`>=44pt/48dp`), safe area & keyboard discipline |
| `react-native-best-practices` | `callstackincubator/agent-skills` | MIT | FPS/TTI/bundle/memory optimization for React Native (`apps/mobile`) |
| `test-driven-development`, `systematic-debugging`, `verification-before-completion` | `obra/superpowers` | MIT | Red-green verification discipline, root-cause tracing, evidence-before-claims gating |
| `pdf` | Local/Anthropic | Verified | Programmatic PDF generation & Arabic glyph shaping QA |
| `webapp-testing` | Local/Anthropic | Verified | Browser verification and Playwright execution methodology |

Note on omitted upstream skills: `callstackincubator/agent-skills` `react-native-testing` returned HTTP 404 on `main`, and `agent-device`/`dogfood` require attached iOS Simulator or Android ADB hardware not present on this build host.

## 2. UI/Engineering Toolchain Evaluation & Compatibility Table

| Resource | Purpose | Existing Equivalent? | Compatibility (`Next 16 / React 19 / TW4 / Expo 58`) | Decision |
|---|---|---|---|---|
| **Tailwind CSS** (`4.3.5`) | Utility tokens, RTL (`ms-/me-/ps-/pe-`), responsive layout | Yes (`apps/web/src/app/globals.css`) | Native baseline | **Keep** (`4.3.5`), unify tokens with `@nabd/design-tokens` |
| **shadcn/ui & Radix UI patterns** | Accessible dialog, drawer, menu, tabs, form field semantics | Partial (`@nabd/ui-web`, `portal/modal.tsx`, `portal/ui.tsx`) | React 19 / Tailwind v4 compatible | **Adopt patterns cleanly** without installing duplicate/competing component kits |
| **Adobe React Spectrum / React Aria** | Enterprise ARIA widgets | `modal.tsx` & semantic HTML/ARIA | Heavy duplicate UI layer alongside `@nabd/ui-web` | **Skip** — avoid second widget runtime; implement WAI-ARIA focus/keyboard traits in shared portal components |
| **Motion for React (`motion/react`)** | Micro-interactions & drawer transitions | CSS keyframes in `globals.css` | Compatible with React 19 | **Optional / CSS-first** — prefer GPU CSS transitions + `prefers-reduced-motion` to keep clinical portal bundle minimal |
| **Lucide Icons** (`lucide-react`) | Unified iconography | Yes (`lucide-react` in `apps/web`) | React 19 compatible | **Keep** on web (`lucide-react`); keep NABD brand SVG logo intact |
| **TanStack Table** (`@tanstack/react-table`) | Enterprise sorting, filtering, column typing, pagination | Plain static `<table>` across `admin/*`, `org/*` | Headless, MIT, React 19 compatible | **Install in `apps/web`** for Clinical Review Queue, Users, Audit, Patients, and Invoices tables |
| **TanStack Virtual** | Virtualizing 1,000+ client rows | Server-side pagination (`take: 20-100`) | React 19 compatible | **Defer** — all large tables use DB-backed server pagination (`pageSize` 20–50) |
| **TanStack Query** | Client cache/mutation sync | Server Components + direct `fetch` helpers | React 19 compatible | **Keep existing RSC + `fetch` pattern** — avoid duplicating fetching architecture |
| **Recharts** (`^3.3.0`) | Lab trends, org operational & quality charts | **Already installed** in `apps/web`, unused in UI | React 19 compatible | **Wire up** with labeled axes, reference bands, accessible tooltips, and fallback data tables |
| **React Hook Form** | Complex form state | Zod + React controlled forms | React 19 compatible | **Defer** — existing Zod + form handlers stay consistent without rewrite |
| **Storybook** | Component catalog/isolation | None (design showcase on live routes) | Extra build dependency | **Defer** — prioritize live E2E + visual verification over maintaining standalone Storybook config |
| **Playwright & `@axe-core/playwright`** | Real browser E2E, RTL/LTR screenshots, WCAG 2.1/2.2 checks | None (no browser suite yet) | Node `>=22`, runs against local Chrome/Edge | **Install as root `devDependencies`** and add E2E + WCAG accessibility suite |
| **WeasyPrint** (Python) | HTML/CSS-to-PDF invoices & reports | `pdf-lib` + `@pdf-lib/fontkit` + `arabic-persian-reshaper` + `bidi-js` | Incompatible with Node-only Vercel `services/api` (requires Python + Pango/Cairo) | **Keep `pdf-lib` native Arabic engine** in `services/api`; reserve WeasyPrint only if a Python PDF worker microservice is added later |
