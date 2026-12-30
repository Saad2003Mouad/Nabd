# NABD visual system

## Product character

NABD should feel calm, clear, and distinctly Arabic-first. Its visual signature combines a deep clinical navy, a warm paper background, and a small pulse of coral. The ECG line, layered doctor portrait, and consent preview belong to NABD's story; they should stay restrained so care tasks remain the focus.

The marketing site can use imagery, editorial type, and carefully paced motion. Patient, doctor, organization, and admin workspaces should use quieter surfaces, compact controls, clear status labels, and predictable navigation.

## Color and type

Use `@nabd/design-tokens` as the shared semantic source for web and mobile. Web-specific Tailwind scales live in `apps/web/src/app/globals.css` and should map to the same values, and `apps/mobile/src/theme.ts` inherits the same semantic palette.

| Role | Token | Value |
| --- | --- | --- |
| Primary structure | navy | `#163B5C` |
| Action and links | blue | `#2878A8` |
| Human accent | coral | `#FF8B7B` |
| Page canvas | background | `#F5F4EF` |
| Main text | text | `#162C34` |
| Secondary text (WCAG AA on canvas) | textMuted | `#475569` |
| Dividers | border | `#E4E8E3` |
| Error and destructive state | error | `#C94B55` |

Use IBM Plex Sans Arabic for Arabic and Inter for Latin text. Keep headings expressive but easy to scan; use tabular numerals for counts, prices, dates, and queue positions. Maintain `>= 4.5:1` contrast (`text-slate-600` `#475569` rather than pale greys on `#F5F4EF` canvas or white cards, and high-contrast `blue-100`/`blue-200` on `#072137` dark portal sidebars). RTL (`nabd_locale=ar`) and LTR (`nabd_locale=en`) must use logical spacing (`start`, `end`, `ps`, `pe`, `inset-inline-*`) and should be reviewed independently.

## Shared Portal & Visualization Architecture

- **Navigation & notifications**: `PortalShell` includes a skip-to-content link, keyboard `:focus-visible` outlines, bottom clearance (`pb-24`) above the floating NABD assistant, and live `/api/v1/notifications` unread counts instead of placeholder badges.
- **Enterprise data tables**: `PortalDataTable` (`apps/web/src/components/portal/data-table.tsx`) uses `@tanstack/react-table` with accessible `aria-sort` column sorting and client-side filtering (e.g., `OrgPatientsTable`).
- **Clinical & operational charts**: `OperationsBarChart` and `LabTrendChart` (`apps/web/src/components/portal/charts.tsx`) wrap Recharts with labeled units, reference bands, empty states, and expandable screen-reader-accessible data `<details>` tables.
- **Mobile experience (`apps/mobile`)**: Four-state async rendering (`loading`, `error` + retry, `empty`, `content`), minimum `44–48dp` interactive targets, safe areas, request timeout guards, and native Arabic/English direction switching.
- **Toolchain & Agent Skills**: See [agent-skills-and-tooling.md](./agent-skills-and-tooling.md) for audited MIT skills and Playwright + `@axe-core/playwright` WCAG 2.1 AA automated browser verification.

## Interaction and motion

- Make search, booking, consent, and account actions immediately legible.
- Use motion to explain state or guide attention. Pointer tilt and ambient movement remain optional decoration and must never carry meaning.
- Keep reduced-motion behavior equivalent in meaning and content. Reveal content must also appear when scripts fail.
- Preserve keyboard focus indicators, labels, button semantics, and useful image alternative text.
- Keep touch targets comfortable on phones; keep filters and result counts visible during directory tasks.
- Prefer CSS transforms and opacity. Add a 3D library only when a measured product interaction needs it.

## Truthful demo content

Public previews use fictional providers and organizations. Label the experience as a demo, do not imply that demo counts describe the live network, and never invite people to enter real patient information. A visual control is not a working feature: persist user choices through an API before describing them as saved.

## Reference notes

These references inform principles rather than provide assets to copy:

- [Cleveland Clinic provider directory](https://my.clevelandclinic.org/providers) puts the provider-search task, filters, and trust context near the top of the journey.
- [Apple HealthKit design guidance](https://developer.apple.com/design/human-interface-guidelines/healthkit) frames health permissions around clear purpose, timely requests, and visible user control.
- [Linear's 2026 interface refresh](https://linear.app/now/behind-the-latest-design-refresh) reduces visual noise so the active task leads; its emphasis on restrained borders and consistent controls is useful for NABD's operational portals.
- [Framer's Arrivo health-tech concept](https://www.framer.com/marketplace/templates/arrivo/) demonstrates a narrative-led health-tech page and explicitly includes reduced-motion support. NABD uses its own story, identity, and implementation.
- [Vercel's design system](https://vercel.com/design) is a reference for keeping interface rules aligned with the component system.

## Review checklist

Before calling a page ready, check Arabic RTL, English LTR, narrow-screen layout, reduced motion, keyboard focus, and truthful demo labeling. Review clinical workflows for clarity before adding decorative effects.
