# Fifth Door — Design System Reference

A single-file reference for product design and AI-assisted design work. Covers the web app (Fifth Door platform) and the Loom game renderer.

---

## Colors

### Brand Palette

| Token | Light Mode | Hex Approx | Description |
|-------|-----------|------------|-------------|
| `--brand-primary` | `oklch(0.332 0.0627 168.62)` | `#074030` | Dark teal — primary brand |
| `--brand-secondary` | `oklch(1 0 0)` | `#e3b77f` | Beige |
| `--brand-accent-dark-grey` | `oklch(0.276 0 0)` | `#3a3a3a` | Dark grey |
| `--brand-accent-slate-grey` | `oklch(0.615 0.035 221)` | `#78959c` | Slate grey |
| `--brand-accent-beige` | `oklch(0.825 0.026 72)` | `#d4cab9` | Warm beige |
| `--brand-accent-rosewood` | `oklch(0.475 0.042 18)` | `#82605d` | Rosewood |
| `--brand-white-hex` | — | `#ffffff` | White |
| `--table-celadon-green-hex` | — | `#a8dcab` | Table surface green |
| `--table-off-white-hex` | — | `#f2f0ef` | Table surface off-white |

### Semantic Theme Tokens (CSS Variables)

These map brand colors to semantic roles. All components use these.

| Token | Value | Role |
|-------|-------|------|
| `--background` | `oklch(1 0 0)` | Page/canvas background |
| `--foreground` | `var(--brand-primary)` | Default text |
| `--card` | `oklch(1 0 0)` | Card surface |
| `--card-foreground` | `var(--brand-primary)` | Card text |
| `--primary` | `var(--brand-primary)` | Primary actions |
| `--primary-foreground` | `oklch(0.985 0 0)` | Text on primary |
| `--secondary` | `oklch(0.97 0 0)` | Secondary surface |
| `--secondary-foreground` | `var(--brand-primary)` | Text on secondary |
| `--muted` | `oklch(0.97 0 0)` | Muted surface |
| `--muted-foreground` | `oklch(0.556 0 0)` | Muted text |
| `--accent` | `oklch(0.97 0 0)` | Accent surface |
| `--accent-foreground` | `var(--brand-primary)` | Text on accent |
| `--destructive` | `oklch(0.577 0.245 27.325)` | Error/delete actions |
| `--border` | `oklch(0.922 0 0)` | Default border |
| `--input` | `oklch(0.922 0 0)` | Input border |
| `--ring` | `oklch(0.708 0 0)` | Focus ring |
| `--sidebar` | `oklch(0.985 0 0)` | Sidebar background |

### Game Color Tokens (Loom Renderer)

Used inside the game shell. Can be overridden per-game via theme.

| Token | Default | Description |
|-------|---------|-------------|
| `--game-primary` | `#074030` | Game identity color |
| `--game-header` | `var(--game-primary)` | Header/nav bar |
| `--game-button` | `var(--game-header)` | Primary button |
| `--game-secondary` | `#d4cab9` | Neutral secondary surface |
| `--game-accent` | `#78959c` | Secondary brand accent |
| `--game-background` | `#ffffff` | Game canvas background |
| `--game-text` | `#171717` | Primary text |
| `--game-text-muted` | `#737373` | Secondary/helper text |
| `--game-text-on-primary` | `#fafafa` | Light text on dark surfaces |
| `--game-success` | `#16a34a` | Success state |
| `--game-error` | `#dc2626` | Error state |
| `--game-warning` | `#f59e0b` | Warning state |
| `--game-interactive` | `#f59e0b` | Interactive affordance accent |
| `--game-border` | `#d4d4d4` | Game UI borders |
| `--game-disabled` | `#a3a3a3` | Disabled elements |
| `--game-focus` | `#3b82f6` | Focus ring |

### Named Color Palette (Available for Game Themes)

```
forest   #074030    teal     #0d9488    blue     #1857fa
sky      #0284c7    orange   #ec5027    lime     #65a30d
amber    #f59e00    rose     #e11d48    violet   #5211dc
indigo   #4338ca    green    #31ad49    gray     #666666
crimson  #db3553    pink     #d946a8
```

### Chart Colors

| Token | Value | Color |
|-------|-------|-------|
| `--chart-1` | `oklch(0.646 0.222 41.116)` | Orange |
| `--chart-2` | `oklch(0.6 0.118 184.704)` | Blue |
| `--chart-3` | `oklch(0.398 0.07 227.392)` | Deep Blue |
| `--chart-4` | `oklch(0.828 0.189 84.429)` | Yellow-Green |
| `--chart-5` | `oklch(0.769 0.188 70.08)` | Yellow |

---

## Typography

### Font Families

| Token | Value | Use |
|-------|-------|-----|
| `--font-display` | `"Bricolage Grotesque", ui-serif, Georgia, serif` | Display headings |
| `--font-heading` | `"Bungee", ui-sans-serif, system-ui, sans-serif` | Game/bold headings |
| `--font-body` / `--font-sans` | `"Instrument Sans", ui-sans-serif, system-ui, sans-serif` | Body text, UI |

Self-hosted: **Satoshi** (400, 500, 700) via `woff2` in `/public/fonts/`.

### Type Scale (Tailwind)

| Class | rem | px |
|-------|-----|----|
| `text-xs` | 0.75rem | 12px |
| `text-sm` | 0.875rem | 14px |
| `text-base` | 1rem | 16px |
| `text-lg` | 1.125rem | 18px |
| `text-xl` | 1.25rem | 20px |
| `text-2xl` | 1.5rem | 24px |
| `text-3xl` | 1.875rem | 30px |
| `text-4xl` | 2.25rem | 36px |

### Heading Styles (Rich Text / Milkdown)

| Tag | Classes |
|-----|---------|
| H1 | `text-4xl font-bold mb-4 border-b-2` |
| H2 | `text-2xl font-semibold mb-3 mt-4 border-b` |
| H3 | `text-xl font-semibold mb-2 mt-3` |
| H4 | `text-lg font-medium mb-2 mt-3` |
| H5 | `text-base font-medium mb-1 mt-2` |
| H6 | `text-sm font-medium text-muted-foreground mb-1 mt-2` |

---

## Spacing & Sizing

### Border Radius

| Token | Value | px |
|-------|-------|----|
| `--radius` | `0.625rem` | 10px (base) |
| `--radius-sm` | `calc(var(--radius) - 4px)` | 6px |
| `--radius-md` | `calc(var(--radius) - 2px)` | 8px |
| `--radius-lg` | `var(--radius)` | 10px |
| `--radius-xl` | `calc(var(--radius) + 4px)` | 14px |

### Container

- `--spacing-container`: `1.5rem` (24px) — standard page padding

### Component Sizing

**Button:**
- Default: `h-9 px-4 py-2`
- Small: `h-8 px-3 gap-1.5`
- Large: `h-10 px-6`
- Icon: `size-9`

**Input:** `h-9 px-3 py-1`

**Card:** `rounded-xl py-6` with `px-6` on header/content/footer

**Badge:** `px-2 py-0.5 text-xs font-medium`

---

## Breakpoints

| Name | Width |
|------|-------|
| `sm` | 640px |
| `md` | 768px |
| `lg` | 1024px |
| `xl` | 1280px |
| `2xl` | 1536px |

### Safe Area (iOS)

```css
.pb-safe    { padding-bottom: env(safe-area-inset-bottom, 0px) }
.pb-safe-4  { padding-bottom: calc(1rem + env(safe-area-inset-bottom)) }
.pb-safe-6  { padding-bottom: calc(1.5rem + env(safe-area-inset-bottom)) }
.pb-safe-8  { padding-bottom: calc(2rem + env(safe-area-inset-bottom)) }
```

---

## Shadows & Elevation

Standard Tailwind shadow scale. No custom shadow tokens.

| Class | Use |
|-------|-----|
| `shadow-xs` | Buttons, inputs, badges |
| `shadow-sm` | Cards |
| `shadow-md` | Modals |
| `shadow-lg` | Dropdowns, popovers |
| `shadow-2xl` | Elevated hover states |

---

## Animations

### Web App

| Name | Duration | Description |
|------|----------|-------------|
| `animate-shimmer` | 2s infinite | Skeleton loading shimmer |
| `slide-up` | 0.3s | Sheet/panel slide in from bottom |
| `slide-down` | 0.25s | Sheet/panel slide out to bottom |

### Game Renderer

| Name | Duration | Description |
|------|----------|-------------|
| `wiggle` | 3s infinite | Small rotation/scale oscillation |
| `bounce` | 0.8s infinite | ±6px vertical bounce |
| `float` | 2s infinite | ±4px gentle vertical bob |
| `shake` | 0.6s infinite | ±3px horizontal shake |
| `dice-fall` | — | Falls from top with opacity |
| `dice-spin` | — | Rotates 720deg |
| `swipe-hint-left/right` | 5s cycle | Nudge hint for swipe affordance |

**Sidebar transition:** `150ms cubic-bezier(0.4, 0, 0.2, 1)` on width/position.

**Framer Motion:** Used for card/piece interactions. Prefer spring easing for physical motion; 150–400ms for UI transitions.

---

## Component Library

### shadcn/ui Components (`packages/web/src/components/ui/`)

Built on Radix UI primitives with CVA for variants.

| Component | Variants / Notes |
|-----------|-----------------|
| `Button` | `default`, `destructive`, `outline`, `secondary`, `ghost`, `link` · sizes: `default`, `sm`, `lg`, `icon` |
| `Card` | `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`, `CardAction` |
| `Badge` | Inline status label |
| `Input` | Standard text input |
| `Textarea` | Multi-line input |
| `Select` | Radix-based select |
| `Checkbox` | Radix checkbox |
| `Switch` | Toggle |
| `RadioGroup` | Radio set |
| `Slider` | Range slider |
| `Dialog` | Modal dialog |
| `AlertDialog` | Confirmation modal |
| `Sheet` | Side drawer |
| `Popover` | Floating panel |
| `Tooltip` | Hover tooltip |
| `DropdownMenu` | Context menu |
| `Tabs` | Tab navigation |
| `Avatar` | User avatar |
| `Progress` | Progress bar |
| `Separator` | Horizontal rule |
| `ScrollArea` | Custom scrollbar container |
| `Table` | Data table |
| `Skeleton` | Loading placeholder |
| `Sonner` | Toast notifications |
| `Sidebar` | App sidebar shell |
| `Form` | React Hook Form integration |
| `Label` | Form label |
| `Breadcrumb` | Navigation breadcrumb |

### Custom App Components (`packages/web/src/components/`)

| Component | Description |
|-----------|-------------|
| `LoadingSpinner` / `LoadingState` | Spinners and full-page loading |
| `EmptyContent` / `EmptyState` | Zero-state UI |
| `ErrorState` | Error display |
| `PageContainer` / `PageHeader` / `PageLayout` | Page scaffold |
| `SearchBar` / `SearchInput` | Search UI |
| `MatchStatus` | Game match status pill |
| `StreamingText` | Animated text streaming |
| `FeatureCard` | Marketing/feature highlight card |
| `Logo` / `Brand` | Brand assets |
| `Icon` | Iconify wrapper |

### Loom Game UI Components (`@fifth-door/loom-client`)

| Component | Description |
|-----------|-------------|
| `Header` | Game header bar |
| `Card` / `Fan` | Playing card + fan layout |
| `Avatar` / `AvatarBar` | Player display in multiplayer |
| `Meter` | Progress/stat bar |
| `Timer` | Countdown / elapsed timer |
| `Modal` | In-game modal |
| `Toast` | In-game toast notification |
| `TurnIndicator` | Whose turn it is |
| `LoadingOverlay` | Full-screen loading |
| `FitRow` / `FitColumn` | Responsive flex layout |
| `AlphaKeyboard` / `NumericKeyboard` | On-screen keyboards |
| `Icon` / `Image` | Icon and image primitives |

---

## Icons

All icons via **Iconify** (`@iconify/react`). Format: `"provider:icon-name"`.

Providers in use: `mdi`, `game-icons`, `streamline-plump`, `mingcute`.

Full icon set defined in `packages/loom/src/sdk/core/Icons.ts`. Key categories:

| Category | Examples |
|----------|---------|
| Status/Feedback | `heart`, `star`, `check`, `x`, `warning`, `sparkles`, `zap` |
| Game Rewards | `trophy`, `medal`, `crown`, `coin`, `gem`, `chest`, `gift` |
| Game Mechanics | `target`, `dice`, `gamepad`, `clock`, `hourglass`, `flag`, `key`, `lock`, `puzzle`, `cards` |
| Card Suits | `suitHearts`, `suitDiamonds`, `suitClubs`, `suitSpades` |
| Shapes | `circle`, `square`, `triangle`, `diamond`, `hexagon` (+ outline variants) |
| Navigation/UI | `menu`, `arrowUp/Down/Left/Right`, `play`, `pause`, `refresh`, `settings`, `search`, `edit`, `trash` |
| Emotions | `happy`, `sad`, `angry`, `confused`, `surprised`, `party`, `love`, `thinking` |
| Nature | `tree`, `flower`, `sun`, `moon`, `cloud`, `fire`, `water`, `waves`, `mountains` |
| Animals | `dragon`, `wolf`, `bird`, `fish`, `cat`, `dog`, `owl`, `rabbit` |
| Combat/RPG | `sword`, `axe`, `hammer`, `wand`, `shield`, `potion`, `scroll`, `skull` |
| Characters | `person`, `robot`, `wizard`, `knight`, `king`, `queen`, `pirate`, `ninja`, `ghost` |
| Food | `apple`, `pizza`, `cake`, `bread`, `meat`, `coffee`, `burger` |

---

## Utilities & Tooling

| Tool | Purpose |
|------|---------|
| `cn()` — `clsx` + `tailwind-merge` | Class merging (`packages/web/src/lib/utils.ts`) |
| CVA (class-variance-authority) | Component variant definitions |
| Framer Motion | Animation for interactive UI |
| Tailwind CSS | Utility-first styling |
| shadcn/ui "new-york" style | Component preset |
| React Hook Form | Form state management |

---

## Dark Mode

Partial support. Custom variant: `@custom-variant dark (&:is(.dark *))`.

Dark mode overrides all brand tokens. Current status: incomplete — check `packages/web/src/index.css` `.dark` block for current state before designing dark-mode features.

---

## Key Files

| File | Contains |
|------|----------|
| `packages/web/src/index.css` | All CSS variables, brand colors, global animations |
| `packages/loom-client/src/styles.css` | Game token palette and semantic game tokens |
| `packages/web/src/components/ui/` | All shadcn/ui components |
| `packages/web/src/components/` | App-specific components |
| `packages/web/src/lib/utils.ts` | `cn()` utility |
| `packages/web/src/lib/gradients.ts` | Shared gradient styles |
| `packages/loom/src/sdk/core/Icons.ts` | Full icon catalog |
| `packages/loom-renderer/src/mweb/animations.css` | Game animation keyframes |
| `packages/web/components.json` | shadcn/ui config |
