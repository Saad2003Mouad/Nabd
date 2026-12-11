---
name: nabd-design-system
description: Apply NABD's Arabic-first visual language, responsive behavior, motion, and demo-data rules when changing the Nabd web or mobile product.
---

# NABD design system

Read `docs/design/design-system.md` and inspect the existing page and tokens before changing a product surface.

- Preserve NABD's navy, medical blue, warm paper, and coral identity.
- Keep marketing storytelling distinct from quiet, task-focused clinical portals.
- Reuse shared semantic values from `@nabd/design-tokens`; keep web CSS values aligned with them.
- Use logical layout properties and check Arabic RTL and English LTR separately.
- Respect `prefers-reduced-motion`, keyboard focus, accessible labels, and mobile touch targets.
- Keep all demo data visibly fictional. Do not present an interaction as saved or complete unless it persists through a real API.
- Do not add a 3D dependency for decoration. Keep medical tasks fast and readable.
- Treat health data, consent, and tenant boundaries as product behavior, not visual decoration.
