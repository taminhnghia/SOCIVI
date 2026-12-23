# SOCIVI V2.5.0-rc.1 — Design System (MP43)

Source of truth: `src/index.css` and `src/components/ui/SociviPrimitives.tsx`.

## 1. Visual Philosophy
- **Flat Architecture:** Solid fills and crisp 1px borders. Zero gradients (`linear-gradient`, `radial-gradient`, `conic-gradient` verified absent from `src/index.css` via `tests/socivi-v25.test.ts`).
- **8px Spacing Grid & Tabular Numbers:** Consistent padding/gaps and `tabular-nums` on KPI counts, dates, and table figures.
- **Zero Static Pill Clutter:** Interactive controls stay single-line and purposeful; metadata renders as clean text lines rather than floating badge soup.

## 2. Official Color Tokens
| Token | Light Mode | Dark Mode (`html.dark`) | Role |
| --- | --- | --- | --- |
| `--socivi-navy` | `#101c35` | `#101c35` | Primary brand anchor |
| `--socivi-teal` | `#2dd4bf` | `#2dd4bf` | Primary accent |
| `--socivi-teal-strong` | `#0f766e` | `#0f766e` | High-contrast teal text on light |
| `--socivi-indigo` | `#6366f1` | `#6366f1` | Focus ring & AI/automation accent |
| `--socivi-bg` | `#f8fafc` | `#0b1220` | Page canvas |
| `--socivi-surface` | `#ffffff` | `#111a2e` | Cards, panels, modals |
| `--socivi-surface-muted` | `#f1f5f9` | `#18233b` | Recessed inputs, table headers |
| `--socivi-border` | `#e2e8f0` | `#24324c` | Standard hairlines |
| `--socivi-border-strong` | `#cbd5e1` | `#334567` | Input & button outlines |
| `--socivi-text` | `#101c35` | `#f1f5f9` | Primary copy |
| `--socivi-text-muted` | `#475569` | `#cbd5e1` | Secondary copy |
| `--socivi-text-subtle` | `#64748b` | `#94a3b8` | Captions & timestamps |
| `--socivi-success` / `bg` | `#16a34a` / `#f0fdf4` | `#4ade80` / `#0d2a1f` | Verified / approved |
| `--socivi-warning` / `bg` | `#d97706` / `#fffbeb` | `#fbbf24` / `#2a200a` | Pending / manual attention |
| `--socivi-danger` / `bg` | `#dc2626` / `#fef2f2` | `#f87171` / `#2c1215` | Failed / blocked |
| `--socivi-info` / `bg` | `#4338ca` / `#eef2ff` | `#a5b4fc` / `#1b1f40` | Informational notice |

## 3. Typography
- Display: `"Plus Jakarta Sans", system-ui, sans-serif` (`text-wrap: balance` on headings).
- Body: `"DM Sans", "Plus Jakarta Sans", system-ui, sans-serif`.
- Monospace: `"JetBrains Mono", ui-monospace, SFMono-Regular, monospace`.
- Readability toggle: `html[data-font-scale="large"]` scales root font size to `112%`.

## 4. Reusable Primitives (`SociviPrimitives.tsx`)
- `SociviButton` (flat variants: primary, secondary, accent, ghost, danger; loading & disabled states)
- `SociviCard` (surface container using semantic tokens)
- `SociviSectionHeader` (title, concise subtitle, right-aligned action slot)
- `SociviEmptyState` (clear next-step action when zero records exist)
- `SociviErrorState` (recoverable error banner with retry action)
- `SociviSkeleton` (non-distracting flat placeholder)
- `SociviToast` (compact transient feedback banner)
