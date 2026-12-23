---
name: "MINDO (מיינדו) Editorial Design System"
description: "High-end editorial AI workspace design system for Hebrew-speaking teachers, pairing warm ivory paper surfaces, deep ink-indigo, champagne gold accents, and semantic source-transparency tags in full RTL."
---

## Overview

**MINDO (מיינדו)** is an editorial AI workspace for Hebrew-speaking teachers that transforms uploaded source material into structured lesson plans and printable worksheets. The aesthetic bridges **Linear's** crisp precision, **Notion's** calm document-first clarity, and the tactile warmth of a refined academic publication.

- **Directionality:** Full Right-to-Left (`dir="rtl"`) across every screen, sidebar, stepper, table, and document canvas. Primary navigation sits on the right; document metadata and inspector panels sit on the left.
- **Mood:** Calm, confident, intelligent, and trustworthy — generous whitespace, warm ivory paper grounds, crisp 1px hairline borders, and soft layered shadows without visual clutter.
- **Iconography:** Thin-line `Material Symbols Outlined` (`weight: 300`, `1.5px` visual stroke) paired with a custom geometric **"M" + spark** inline SVG brand mark for MINDO. Never use emojis as UI icons.

## Colors

The palette anchors on warm academic ivory (`#FAF8F4`) and pure paper white (`#FFFFFF`) with hairline borders (`#ECE7DD`). Deep ink-indigo (`#1B1F4B`) commands authority on primary actions and dark brand panels, while champagne gold (`#C9A24B`) is reserved sparingly for active indicators, premium highlights, and hover warmth. Muted violet (`#6B5BD2`) signifies AI generation and expansion, and three semantic source-transparency tags — emerald (`#1F8A5B`), violet (`#6B5BD2`), and coral (`#D9534F`) — make source attribution unmistakable.

```yaml
colors:
  ivory-ground: "#FAF8F4"
  paper-white: "#FFFFFF"
  hairline-border: "#ECE7DD"
  border-strong: "#D8D1C4"
  primary: "#1B1F4B"
  on-primary: "#FFFFFF"
  primary-hover: "#282C59"
  primary-container: "#F1EFFF"
  on-primary-container: "#1B1F4B"
  accent: "#C9A24B"
  on-accent: "#14152B"
  accent-container: "#FBF6EA"
  on-accent-container: "#634B12"
  secondary: "#6B5BD2"
  on-secondary: "#FFFFFF"
  secondary-container: "#F2EFFE"
  on-secondary-container: "#4430A9"
  background: "#FAF8F4"
  on-background: "#14152B"
  surface: "#FFFFFF"
  on-surface: "#14152B"
  on-surface-variant: "#5B5E78"
  surface-container-low: "#F5F2EB"
  surface-container: "#EFECE3"
  surface-container-high: "#E6E1D6"
  outline: "#ECE7DD"
  outline-variant: "#D8D1C4"
  source-emerald: "#1F8A5B"
  on-source-emerald: "#0C0C0C"
  source-emerald-container: "#EAF6F0"
  on-source-emerald-container: "#145C3D"
  expansion-violet: "#6B5BD2"
  on-expansion-violet: "#FFFFFF"
  expansion-violet-container: "#F2EFFE"
  on-expansion-violet-container: "#4430A9"
  missing-coral: "#B83531"
  on-missing-coral: "#FFFFFF"
  missing-coral-accent: "#D9534F"
  missing-coral-container: "#FDF0EF"
  on-missing-coral-container: "#9E2A27"
  sidebar-dark: "#1B1F4B"
  on-sidebar-dark: "#FFFFFF"
  sidebar-dark-muted: "#BFC2F9"
```

## Typography

Headings use **Frank Ruhl Libre**, an editorial Hebrew serif with generous letter-spacing and dignified proportions. All UI controls, navigation, metadata, and body copy use **Heebo** for crisp legibility at 16px body size and clear numeric alignment (`tabular-nums`).

```yaml
typography:
  display-lg:
    fontFamily: "Frank Ruhl Libre"
    fontSize: 44px
    fontWeight: 700
    lineHeight: 54px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Frank Ruhl Libre"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Frank Ruhl Libre"
    fontSize: 34px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "Frank Ruhl Libre"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Frank Ruhl Libre"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 0px
  headline-sm:
    fontFamily: "Frank Ruhl Libre"
    fontSize: 20px
    fontWeight: 500
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Heebo"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Heebo"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Heebo"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Heebo"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Heebo"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Heebo"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Heebo"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Heebo"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop screens target a `1440px` wide frame with a `260px` persistent right-hand RTL sidebar and generous `32px–48px` content padding. Mobile screens target `390px` with `16px–20px` horizontal gutters and a collapsible drawer or bottom/top compact header. Spacing follows a strict `4px / 8px` rhythm.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 32px
```

## Elevation & Depth

Depth is achieved through subtle tonal stepping from warm ivory (`#FAF8F4`) to crisp paper white (`#FFFFFF`) framed by `1px` hairline borders (`#ECE7DD`), paired with soft, diffused ambient shadows (`0 2px 12px rgba(27, 31, 75, 0.04)`, `0 12px 32px rgba(27, 31, 75, 0.06)`). Subtle glassmorphism (`backdrop-blur-md` with semi-transparent white) is reserved strictly for floating panels, modals, and toast notifications. Hero sections may use a whisper-soft radial indigo-to-violet glow behind the editorial canvas.

## Shapes

Cards and document sheets use generous `16px–20px` corner radii (`lg`, `xl`), while interactive inputs, buttons, and segmented controls use `12px` (`md`) for tactile precision. Tags and status pills use `9999px` (`full`).

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel calm, responsive, and deliberate: buttons transition smoothly to warm gold hover accents (`150ms`), cards lift subtly with soft shadow expansion (`200ms`), and AI generation states use a gentle, unhurried shimmer rather than jarring spinners.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Language & Tone:** All UI copy is in natural, respectful, modern Hebrew addressed in feminine-inclusive teacher voice where specified (e.g., "התחילי בחינם", "העלי חומר מקור", "הפיקי תוצרים", "שלחי לי קישור לאיפוס"). Tone is calm, intelligent, and reassuring — never patronizing or overly playful.
- **Terminology:** Consistent domain vocabulary: "חומר מקור" (source material), "תוצרים" (outputs), "מערך שיעור" (lesson plan), "דף עבודה" (worksheet), "מראה לוח" (board view), "מידת הסתמכות" (reliance mode), "מהמקור" / "הרחבה" / "חסר מידע".
- **Action Labels:** Specific verb-led labels ("הפיקי תוצרים", "שמירה כתבנית", "אישור התוצר", "הורדת PDF").
- **Numbers & Dates:** Hebrew-locale formatting with `tabular-nums` (e.g., `19 בדצמבר 2026`, `45 דקות`, `כיתה ה׳`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Stepper** → `@components/stepper.html` — `stepper-standard`, `stepper-invalid`
- **Toast** → `@components/toast.html` — `toast-success`
