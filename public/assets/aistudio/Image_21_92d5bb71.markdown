---
name: Editorial Streetwear Vanguard
colors:
  surface: '#fcf9f8'
  surface-dim: '#dcd9d9'
  surface-bright: '#fcf9f8'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f6f3f2'
  surface-container: '#f0edec'
  surface-container-high: '#ebe7e7'
  surface-container-highest: '#e5e2e1'
  on-surface: '#1c1b1b'
  on-surface-variant: '#3b4b35'
  inverse-surface: '#313030'
  inverse-on-surface: '#f3f0ef'
  outline: '#6b7c63'
  outline-variant: '#b9ccaf'
  surface-tint: '#026e00'
  primary: '#026e00'
  on-primary: '#ffffff'
  primary-container: '#00ff00'
  on-primary-container: '#027100'
  inverse-primary: '#02e600'
  secondary: '#5e5e5e'
  on-secondary: '#ffffff'
  secondary-container: '#e2e2e2'
  on-secondary-container: '#646464'
  tertiary: '#5d5f5f'
  on-tertiary: '#ffffff'
  tertiary-container: '#dcdcdc'
  on-tertiary-container: '#5f6161'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#77ff61'
  primary-fixed-dim: '#02e600'
  on-primary-fixed: '#002200'
  on-primary-fixed-variant: '#015300'
  secondary-fixed: '#e2e2e2'
  secondary-fixed-dim: '#c6c6c6'
  on-secondary-fixed: '#1b1b1b'
  on-secondary-fixed-variant: '#474747'
  tertiary-fixed: '#e2e2e2'
  tertiary-fixed-dim: '#c6c6c7'
  on-tertiary-fixed: '#1a1c1c'
  on-tertiary-fixed-variant: '#454747'
  background: '#fcf9f8'
  on-background: '#1c1b1b'
  surface-variant: '#e5e2e1'
typography:
  display-hero:
    fontFamily: Space Grotesk
    fontSize: 64px
    fontWeight: '700'
    lineHeight: 68px
    letterSpacing: -0.04em
  display-hero-mobile:
    fontFamily: Space Grotesk
    fontSize: 38px
    fontWeight: '700'
    lineHeight: 42px
    letterSpacing: -0.03em
  headline-lg:
    fontFamily: Space Grotesk
    fontSize: 40px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.03em
  headline-lg-mobile:
    fontFamily: Space Grotesk
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Space Grotesk
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 34px
    letterSpacing: -0.02em
  headline-sm:
    fontFamily: Space Grotesk
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 26px
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
    letterSpacing: -0.01em
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: 0em
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 18px
    letterSpacing: 0.01em
  price-display:
    fontFamily: Space Grotesk
    fontSize: 22px
    fontWeight: '700'
    lineHeight: 26px
    letterSpacing: -0.02em
  label-caps:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '700'
    lineHeight: 14px
    letterSpacing: 0.08em
  label-badge:
    fontFamily: Space Grotesk
    fontSize: 10px
    fontWeight: '700'
    lineHeight: 12px
    letterSpacing: 0.1em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-mobile: 0.75rem
  margin: 3rem
  margin-mobile: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
  space-2xl: 4rem
---

## Brand & Style

This design system establishes an ultra-high-contrast, editorial streetwear aesthetic calibrated for a premier sneaker destination in Cali, Colombia. Drawing structural cues from global cultural flagships such as Kith, Solebox, and Nike SNKRS, the design language merges brutalist discipline with stark, gallery-grade minimalism.

The brand personality is authoritative, energetic, and culturally tuned. The core tension lies between immaculate monochrome structure (clinical stark whites, ink blacks, razor borders) and kinetic, deliberate shocks of hyper-saturated neon green (`#00FF00`). Neon is never applied as an ambient wash; it serves strictly as an energetic catalyst for drops, limited-edition hype badges, conversion triggers, and tactile interaction feedback.

The user experience evokes the atmosphere of an elite downtown concept store: high air volume (generous whitespace), industrial precision typography, tactile physical borders, and museum-like product presentation that celebrates footwear silhouettes as sculptural art.

## Colors

The palette operates under a high-contrast discipline where raw black and pristine white dominate 95% of the viewport, reserving the neon green for laser-focused visual punctuation.

### Palette Architecture
- **Primary Accent (`#00FF00` - Hyper Neon Green):** Reserved exclusively for live inventory drops, release date countdowns, hover flashpoints, active filter states, and conversion-critical micro-tags (e.g., "LIMITED DROP", "EXCLUSIVE"). Text displayed atop `#00FF00` must unconditionally render in pure `#000000` for optimal readability and brutalist punch.
- **Primary Ink (`#000000`):** Pure optical black. Anchors typography, high-impact display headers, primary 1.5px structural borders, and sharp navigational chrome.
- **Canvas Base (`#FFFFFF`):** Pure clinical white. Acts as the primary viewport surface, delivering maximum light and framing footwear photography with gallery austerity.
- **Secondary Surface Neutral (`#F5F5F5`):** Ultra-light neutral grey. Engineered as an isolating backdrop for product display tiles, subtle zebra rows in technical specs, and neutral badges.
- **Structural Outlines (`#E5E5E5` and `#000000`):** Subtle `#E5E5E5` lines demarcate passive structural grids, while sharp `#000000` rules frame interactive surfaces and focused states.
- **Muted System Text (`#707070`):** Secondary meta-labels, product SKUs, and breadcrumbs.

## Typography

The typography system pairs the geometric tension of `Space Grotesk` with the rational, engineered precision of `Inter`. 

### Hierarchy & Style Rules
- **Editorial Display & Headlines:** Driven by `Space Grotesk` in high weights. Primary promotional banners, collection launches, and modular section titles must be rendered in full uppercase with negative tracking (`-0.03em` to `-0.04em`) to establish an unmistakable streetwear editorial presence.
- **Product Nomenclature & Narratives:** Standard body copy and technical shoe specifications leverage `Inter` at normal tracking, prioritizing scannability and legibility against high-contrast backgrounds.
- **Price Format (COP):** Colombian Peso prices represent a cornerstone commerce token. Format as `$489.900 COP` utilizing `price-display` in tabular alignment so digits maintain structural stability during filter updates. The currency indicator `COP` must appear in uppercase alongside the integer string.
- **Micro-labels & Categorical Tags:** Render in uppercase using `label-caps` or `label-badge` with generous letter spacing (`+0.08em` to `+0.1em`) to create an industrial, serialized specimen stamp aesthetic.

## Layout & Spacing

The layout model operates as an editorial, multi-tier grid designed for high-density product scanning balanced with large-format product lookbooks.

### Grid Architecture
- **Desktop (12 Columns):** 12-column fluid grid, `3rem` (48px) exterior page margin, `1.5rem` (24px) gutters. Product grids typically default to 3 or 4 columns (spanning 4 or 3 grid columns respectively).
- **Tablet (8 Columns):** 8-column fluid grid, `2rem` (32px) exterior margins, `1rem` (16px) gutters. Product listings reflow to a balanced 2-column or 3-column layout.
- **Mobile (4 Columns):** 4-column fluid layout with an edge-to-edge rhythm, `1rem` (16px) canvas margins, and `0.75rem` (12px) gutters. Product catalogs standardise on a 2-column masonry or 1-column high-detail stack.

### Spacing Cadence
Inter-element spacing adheres to a strict 8pt base metric:
- Micro gaps (`space-xs`, `space-sm`) govern badge-to-title proximities and swatch selectors.
- Component-level padding (`space-md`, `space-lg`) regulates card inner shells and interactive button dimensions.
- Sectional separations (`space-xl`, `space-2xl`) frame drop announcements, editorial lookbooks, and category dividers.

## Elevation & Depth

This design system avoids soft, simulated skeuomorphic shadows. Spatial hierarchy is defined via **architectural planar boundaries**, **bold ink contours**, and **high-contrast tonal shifting**.

### Depth Tiers
1. **Tier 0 (Base Canvas):** Pure `#FFFFFF` background.
2. **Tier 1 (Surface Embeds):** `#F5F5F5` tone used for product image display plates and inline filter sidebars. Elevation is communicated by clean tonal contrast without borders.
3. **Tier 2 (Interactive Floating UI):** Sticky header navigation, size-picker sheets, and drawer carts. Surfaces retain pure `#FFFFFF` backed by crisp structural boundaries (`border-b: 1.5px solid #000000`).
4. **Tier 3 (Modals & Quick Buys):** Grounded by a sharp 1.5px solid `#000000` border, offset with a hard, brutalist drop silhouette: `box-shadow: 4px 4px 0px #000000`. No gaussian blur is permitted.

### The Focus & Hover Dynamic
Instead of elevated blurs, hovering over an element triggers high-contrast surface inversions: borders snap to deep black, surfaces transition from `#FFFFFF` to `#00FF00`, or subtle image scale transformations (`scale-105`) occur inside clipped `#F5F5F5` card containers.

## Shapes

The design system adopts a controlled **Soft (`roundedness: 1`)** geometry. While brutalist and high-contrast in layout, subtle edge rounding introduces an ergonomic, contemporary sneaker-boutique refinement, avoiding the cold hostility of pure razor points.

- **Base Elements (`rounded`, 0.25rem / 4px):** Product badges, micro-tags, filter pills, input fields, and standard buttons.
- **Larger Containers (`rounded-lg`, 0.5rem / 8px):** Product preview containers, cart flyouts, toast notifications, and modal viewports.
- **Editorial Silhouettes (`rounded-none`, 0px):** Full-bleed lookbook banners, sticky navigation bars, and footer partitions maintain crisp geometric terminal lines to honor structural grid divisions.

## Components

### 1. Buttons
- **Primary Button (The Signature Invert):**
  - Resting: `#FFFFFF` fill, 1.5px solid `#000000` border, `#000000` uppercase typography (`Space Grotesk`, semi-bold, tracking-wide), `rounded` (4px).
  - Hover / Focus: Instant or micro-timed transition (`150ms ease-out`) to `#00FF00` fill, border remains `#000000`, text remains pure `#000000`.
  - Active: Surface depresses subtly with a `transform: translate(1px, 1px)`.
- **Secondary / Action Button:**
  - Solid `#000000` fill with white text. Hover flips background to `#00FF00` and typography to `#000000`.

### 2. Micro-Tags & Hype Badges
- **Limited / Release Tag:** Compact height, padded (`space-xs` vertical, `space-sm` horizontal), `#00FF00` fill with solid `#000000` uppercase text (`label-badge`). Positioned over the top-left of footwear imagery.
- **Neutral Category Tag:** `#F5F5F5` background, `#000000` border at 1px, `#000000` text.

### 3. Product Cards
- **Image Shell:** Outer container filled with `#F5F5F5`, border 1px solid `#E5E5E5`, `rounded-lg`. Houses transparent PNG sneaker assets with ample breathing room. Hover subtly scales the shoe silhouette (`scale-105`).
- **Content Block:** Direct vertical hierarchy:
  1. Brand / Edition (Muted, `label-caps`, uppercase).
  2. Model Name (`headline-sm`, high-emphasis black).
  3. COP Price Token (`price-display`, e.g., `$649.900 COP`).
  4. Quick Size Picker: Appears on desktop hover as a row of small `#FFFFFF` boxed tiles with 1px `#000000` outlines.

### 4. Form Inputs & Selectors
- **Fields:** Crisp 1.5px solid `#000000` border, pure `#FFFFFF` background, `rounded` (4px). Placeholder styled in `#707070`. Focus state: border thickness stays 1.5px `#000000`, accompanied by a 2px offset outline of `#00FF00`.
- **Shoe Size Swatches:** Minimal square chips (`44px x 44px`). Out of stock items feature a diagonal strike-through rule `#E5E5E5`. Active selected size transitions to `#000000` fill with `#00FF00` text.

### 5. Sticky Navigation Chrome
- **Header:** Height fixed at 64px, pure `#FFFFFF` background with a razor-thin bottom border `1.5px solid #000000`. Centered monolithic logotype, minimal icon-based actions (Search, Bag with `#00FF00` counter bubble, Profile).
- **Marquee Ticker:** High-tempo urban announcement ribbon: `#000000` background, scrolling uppercase `#00FF00` text broadcasting exclusive drops, shipping terms across Colombia, and physical Cali boutique updates.