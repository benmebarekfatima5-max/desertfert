# 10 — Internationalization: Arabic RTL and English LTR

Locales in v1: `ar` (default for the Algerian market) and `en`.
`fr` is *reserved* (dictionary file may be scaffolded empty, not exposed in
UI) per spec §A. Locale prefixing: `/ar/...`, `/en/...`; user preference
stored on the profile and in a cookie.

## 1. Mechanism

- Dictionary-based strings (`locales/ar.json`, `locales/en.json`) with
  typed keys; every user-visible string, error, empty state and warning goes
  through them — no hardcoded UI text in components (lint-enforceable).
- `dir`/`lang` set on `<html>` per locale: `ar → rtl`, `en → ltr`.
- Layout uses CSS **logical properties exclusively** (`margin-inline-start`,
  `padding-inline-end`, `inset-inline-start`, `text-align: start`, flexbox/
  grid auto-flip). Physical `left/right` in components is a review defect.
- Icons that imply direction (back/forward arrows) flip with `dir`; charts
  keep time reading left→right but axis labels localize; numbers use
  `Intl.NumberFormat`/`Intl.DateTimeFormat` per locale.

## 2. Scientific content rules (critical)

- Scientific values and units (`ECe 4.2 dS/m`, `P2O5`) are rendered inside
  `<bdi dir="ltr">` islands so Arabic sentence flow never scrambles them.
- Parameter names carry a short localized plain-language gloss for farmers
  plus the technical term (e.g. localized "soil salinity (ECe)").
- Explanations exist in both locales at the **data** level
  (`explanationAr/En` on plan lines) — translation is stored with the plan,
  so historical PDFs remain correct even if dictionaries later change.
- Dates: Gregorian lab/operation dates with locale formatting; Hijri is not
  used for records (engineering decision; revisit only on user request).

## 3. Fonts & offline behaviour

System font stack first (full Arabic shaping on Windows: Segoe UI/Tahoma),
with an optional bundled Arabic webfont only if the Phase-3 design review
shows a need — no runtime dependency on external font CDNs for local use.

## 4. Design tokens (visual identity, spec §9)

Sand beige surfaces, palm-green primary actions, earth-brown headings,
white content cards; the same tokens work in both directions because they
are colour/typography only. Contrast: body text ≥ 4.5:1 in both locales;
touch targets ≥ 44px for field use.

## 5. Acceptance tests (Phase 4)

Screenshot/RTL pass in `ar` for every main journey (no clipped overflow,
mirrored navigation, correctly ordered mixed-direction strings), `en` LTR
regression pass, PDF spot-check in both locales (doc 04 Reports).
