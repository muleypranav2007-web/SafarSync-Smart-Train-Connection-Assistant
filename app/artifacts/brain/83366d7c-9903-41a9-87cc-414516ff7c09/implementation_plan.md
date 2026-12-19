# SafarSync Rebrand & Wordmark Styling

Replace every instance of "FOG MODE" across the user interface, browser metadata, CSV exports, server logs, and default cloud resource names with **SafarSync**, while updating the selected sidebar brand label to refined title-case styling with a split white-and-blue accent treatment.

## User Review & Critical Decisions

> [!IMPORTANT]
> **Confirmed Decisions from Clarification**
> - **Confirmed Decision 1 — Full Rename Scope**: Replace all "FOG MODE" references across visible UI text, browser tab title, exported CSV filename, server health/log messages, and default cloud resource identifiers (`safarsync-*`).
> - **Confirmed Decision 2 — Wordmark Casing & Accent Styling**: Update the selected sidebar brand label from all-caps `FOG MODE` to title-case **`SafarSync`** with refined two-tone styling (`Safar` in crisp white, `Sync` in the existing railway-blue accent `text-blue-400`) while keeping the existing font family (`Plus Jakarta Sans`) and navigation icon intact.
> - **Decision Gate — Existing Local Demo Store**: On first start after switching the local store default to `safarsync-store.json`, the app will automatically migrate existing records from the previous demo store if present (or seed clean `safarsync-connection-monitor` defaults), preventing unexpected data loss.
> - **Note — Workspace Name Constraint**: The external workspace manifest name remains unchanged to comply with project metadata guidelines, while the app's own page title and OpenGraph metadata are fully updated to SafarSync.

## 1. Overview & Core Concept

- **What It Does**: Updates the train connection risk assistant's brand identity end-to-end from "FOG MODE" to **SafarSync**, giving both the user-facing dashboard and its underlying AWS-ready service identifiers, exports, and logs a cohesive product name.
- **Target Audience / Persona**: Railway passengers and demo reviewers monitoring connecting train risk, fog delay buffers, and simulated cloud alerting workflows.
- **Key Value**: Eliminates mixed legacy branding across screens, downloaded spreadsheets, deployment guides, and backend diagnostics, while sharpening the brand mark's visual clarity in the sidebar header.

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Desktop Sidebar & Mobile Drawer**: Users see the updated `SafarSync` wordmark anchored at the top of the primary navigation rail (and inside the slide-out drawer on mobile), keeping the exact `h-16` header rhythm and single-line alignment.
  2. **Browser Metadata & Error States**: Tab title, social preview title, and backend connectivity fallback message consistently display `SafarSync`.
  3. **History Export**: Clicking **Export CSV** on Journey History downloads `safarsync-journey-history.csv` with identical column structure and formula-safe escaping.
  4. **Cloud Pipeline & Diagnostics**: The deployment configuration reference card, recent monitor run rule names, health endpoint response, and console logs consistently reflect the `safarsync-*` naming convention.
- **Visual Identity & Theme**:
  - *Aesthetic Direction*: Deep-navy railway operations dashboard with disciplined, restrained contrast and crisp typographic structure (dark mode preserved).
  - *Color Palette & Mood*: Retains the existing 60-30-10 dark navy scheme — deep canvas (`#060D1A`), structural sidebar/surface (`#081222` / `#0B1628`), hairline dividers (`slate-800/80`), crisp white text (`#FFFFFF` / `#F1F5F9`), and focused railway-blue accent (`#3B82F6` / `#60A5FA` via `text-blue-400`).
  - *Typography & Hierarchy*: Keeps `Plus Jakarta Sans` (`font-display`) for the brand wordmark and headings, `DM Sans` for body copy, and `JetBrains Mono` with `tabular-nums` for metrics and resource identifiers. Shifts the wordmark from shouting all-caps (`FOG MODE`) to clean title-case (`SafarSync`) at `text-base font-bold tracking-tight whitespace-nowrap shrink-0`, splitting emphasis by color (`Safar` white, `Sync` `text-blue-400`).
  - *Component Styling & Layout*: Zero structural layout changes outside the targeted wordmark text/accent and string replacements. All controls remain single-line with existing hover/focus transitions.
- **Interactive Feedback & Motion**: Existing toast feedback, skeleton loaders, error retry state, and 150ms–200ms hover transitions remain unchanged.

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Split-Tone Wordmark Accent Instead of Custom SVG or New Color**
  - *Chosen Approach*: Render `Safar` in white and `Sync` in the existing `text-blue-400` accent on the selected sidebar label (and mirror it in the mobile drawer for visual parity).
  - *Why*: Respects the existing dark-navy 60-30-10 palette, meets WCAG AA contrast on `#081222`, and avoids introducing discordant hues or decorative chrome.
  - *Alternatives Considered*: Keeping plain white all-caps (did not satisfy the user's request for casing/accent updates) or adding a multi-stop neon gradient (conflicts with the dashboard's utilitarian precision aesthetic).
- **Decision 2 — Scope of Backend Rename (`safarsync-*` Defaults)**
  - *Chosen Approach*: Update default DynamoDB table names, Lambda function name, EventBridge rule name, SNS topic suffix, API health identifier, server log prefixes, and the environment variable template to `safarsync-*`, while keeping environment variable *keys* (`DYNAMODB_JOURNEYS_TABLE`, `EVENTBRIDGE_RULE_NAME`, etc.) unchanged.
  - *Why*: Keeps existing deployment scripts and IAM configuration schemas backward-compatible while ensuring zero residual `fog-mode` branding appears in UI references, logs, or fresh demo environments.
- **Decision 3 — Preserve `fogSeverity` Domain Terminology**
  - *Chosen Approach*: Keep functional domain concepts like "fog buffer", "fog severity", and the `CloudFog` concept intact where they describe weather-induced train delays.
  - *Why*: Those terms describe railway delay physics rather than the old product brand name; renaming them would distort the app's domain meaning.

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **Architecture & Component Diagram**:

```text
┌─────────────────────────────────────────────────────────────────┐
│                    SafarSync Browser Client                     │
│  ┌─────────────────────┐  ┌──────────────────────────────────┐  │
│  │  HTML Head Metadata │  │  Navigation Shell & Drawer       │  │
│  │  title / og:title   │  │  Wordmark: Safar[Sync]           │  │
│  └─────────────────────┘  └──────────────────────────────────┘  │
│  ┌─────────────────────┐  ┌──────────────────────────────────┐  │
│  │  Journey History    │  │  Cloud Pipeline Reference        │  │
│  │  safarsync-*.csv    │  │  safarsync-* env var examples    │  │
│  └─────────────────────┘  └──────────────────────────────────┘  │
└───────────────────────────────┬─────────────────────────────────┘
                                │ REST JSON (/api/*)
┌───────────────────────────────▼─────────────────────────────────┐
│                   SafarSync Express Server                      │
│  ┌─────────────────────┐  ┌──────────────────────────────────┐  │
│  │  Health & Logging   │  │  Config & Resource Defaults      │  │
│  │  "SafarSync API"    │  │  safarsync-{journeys,alerts,...} │  │
│  └─────────────────────┘  └──────────────────────────────────┘  │
│  ┌─────────────────────┐  ┌──────────────────────────────────┐  │
│  │  Seed Monitor Runs  │  │  Local JSON Store                │  │
│  │  safarsync-monitor  │  │  data/safarsync-store.json       │  │
│  └─────────────────────┘  └──────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

- **Data Model & State**: No schema changes to journeys, notifications, evaluations, or monitor runs. Only default string identifiers for rule names, resource labels, and the local store filename change to the `safarsync-*` prefix.
- **Interactive Component & State Mapping**:
  - **Sidebar & Mobile Drawer Wordmark**: Pure presentational update targeting the selected brand span (`SafarSync` with white/blue split accent) and its mobile drawer counterpart.
  - **CSV Export Handler**: Updates the generated download attribute to `safarsync-journey-history.csv` while keeping client-side filtering and escaping logic unchanged.
  - **Backend Error Fallback & Health Check**: Updates user-facing error copy and `/api/health` service string without altering retry or polling behavior.
  - **Local Store Loader**: Reads the new store path by default; if absent, checks for the legacy store file once and migrates existing journey/alert records cleanly before persisting under the new name.
- **Key Sequences & Integrations**: Server startup logs, API error logs, and the AWS deployment reference card all emit `SafarSync` / `safarsync-*` labels. Environment variable override behavior (`DATA_MODE=aws`) remains completely unchanged.
