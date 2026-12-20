# Pastel Clinic

A warm, calm dashboard language for care teams: a cream ground, one black spine, and soft pastel cards that each carry one kind of number.

Pastel Clinic was drawn from a single reference screenshot of a clinic dashboard. The values are read from that picture, so treat them as close matches, not exact source values. There is no logo; product names are set in plain type.

## Content fundamentals

- **Greet, then count.** A screen opens with a short, human greeting in `display` ("Good morning, Dr. Rivera"), then one sentence in `body` / `muted` that sums up the day in numbers: "45 patients are waiting today. You also have one live event."
- **Numbers lead, units follow.** Stats read value-first in `label` with a short unit (`14 pers`, `24 min`, `01:30 h`) and a caption underneath in uppercase `caption` (`AVERAGE`, `IN CLINIC`, `22–32 Y.O`).
- **Card titles end with a colon.** "Patients:", "Visits summary:", "By condition:". It reads like a form label: here is what follows.
- **Short labels.** Nav items, chips and buttons are one or two words in sentence case: "Add event", "View all details", "Test results".
- **Clinical facts stay plain.** Observations and prescriptions are written as plain sentences. No emoji, no exclamation marks.

## Visual foundations

### Colour

| Role | Tokens | Rule |
| --- | --- | --- |
| Ground | `canvas`, `surface`, `surface-sunken` | Cream everywhere. `surface-sunken` for resting rows, `surface` for pills and inputs that sit on colour. |
| Spine | `ink`, `on-ink`, `on-ink-muted`, `pink-accent` | The sidebar, primary buttons and selected chips are solid `ink`. `pink-accent` is the only colour allowed on ink. |
| Pastels | `yellow`, `pink`, `olive`, `blue` | One pastel per card, and one meaning per pastel within a screen: yellow = counts, pink = time and visits, olive = condition, blue = sessions. |
| Deep tones | `yellow-deep`, `pink-deep`, `olive-deep`, `blue-deep` | Only on their own pastel or on canvas: decorative shapes, chart bars, tags, avatars, time pills. Never as text colour. |
| Text | `ink`, `ink-soft`, `muted` | `ink` on everything. `ink-soft` for secondary text on pastels, `muted` for secondary text on cream. |

- Text on a pastel is always `ink` or `ink-soft`, never white.
- A selected list row turns `pink` and joins its detail panel, which is also `pink`, so selection reads as one shape.
- Chart lines and bars are `ink`. The one highlighted bar or point is `ink`; the rest are the card's deep tone.

### Type

One family, **Instrument Sans** (Google Fonts, 400–700), falling back to Helvetica Neue / Arial. Medium (500) for display and titles, semibold (600) for numbers, regular for running text. Display tracks slightly tight (−0.02em); captions track open (+0.06em) and are uppercase.

### Shape and space

- **Round, not sharp.** Cards `radius-lg`, rows `radius-md`, every control `radius-pill`. The app frame itself is `radius-xl` with a 2px `frame` outline.
- **Flat.** No shadows. Depth comes from colour steps: canvas → `surface-sunken` → pastel → `ink`.
  (SaveBite: the one exception is `shadow-glass` on glass surfaces; see "SaveBite additions".)
- **Shapes on cards.** Each pastel card can carry one oversized decorative shape in its deep tone (cross, heart, triangle, burst), bleeding off a corner behind the content. One per card, `aria-hidden`.
- **Spacing.** Cards gap `space-3`, card padding `space-5`, page gutters `space-6`.
- **Dashed means "available".** Unselected scope chips have a dashed `line` outline; the selected one is solid `ink`.

### Layout

A fixed dark sidebar (≈160px, `ink`, `radius-lg`) on the left; a main column with a greeting, a 2 × 2 grid of pastel stat cards, then a list and a detail panel; a right rail with a month calendar and a day timeline. Round icon buttons (user, notifications, settings) sit top-right in `ink`.

## Iconography

Line icons on a 24px grid, 1.6px stroke, round caps and joins, `currentColor`, no fills. Inside list rows an icon sits in a 32px disc of the row's pastel or deep tone. The set ships as the `Icon` component (search, bell, user, settings, grid, calendar, users, chart, book, bookmark, chat, dollar, doc, logout, stethoscope, video, heart, plus, chevrons, arrows, refresh, download). The reference's original icons are not included; these are drawn fresh in the same style.

## Components

`Button`, `IconButton`, `Icon`, `Chip`, `Tag`, `TimePill`, `Avatar`, `StatCard`, `ListRow`, `NavItem`, `SearchField`, all exported on `window.PastelClinic` and built on React 18. Load the font yourself:

```html
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&display=swap">
```

## SaveBite additions

Added for SaveBite (2026-12-02), built only from the tokens and rules above. Guidelines in
`components/<Name>/README.md`:

- `Field` (text input, select, textarea), `Checkbox`, `Alert`, `Stepper`, `Spinner`,
  `EmptyState`, `AppShell` (sidebar frame and guest top bar).
- **Errors use no extra colour.** An error is marked by the `alert` icon and wording, a 2px
  `ink` border on the field, and a `pink` error alert. Destructive actions use the `secondary`
  button followed by a confirm step that says what will happen. The `location-red` token is
  reserved for the customer's current-location map pin and is not an error or status colour.
- **Order status badges use olive:** show the status word on an olive pastel with ink text;
  labels carry the meaning as well as colour. Other status badges remain neutral, with a 1px
  `line` hairline so they stay visible on `surface-sunken` rows.
- **Glass (frosted, translucent surfaces).** Adapted from the "Materials & depth" guidance in
  [emilkowalski/skills](https://github.com/emilkowalski/skills) (`apple-design`). Used only where
  content passes underneath, never on ordinary cards:
  - `glass`: light glass for floating chrome (the sticky guest top bar and phone top bar):
    `canvas` at 75% + 20px blur, 1px `surface` top edge, `shadow-glass`.
  - `glass-dark`: heavy dark glass for the phone menu sheet: `ink` at 85% + blur.
  - **Glass stat card:** the whole card is one glass surface: its pastel at 65% + 12px blur
    over the card's tilted shape, which shows through blurred; 1px `surface` edge and
    `shadow-glass`. Solid pastel for reduced transparency / more contrast.
  - **Text on glass is `ink` (on dark glass `on-ink`), never grey:** what shows through
    changes, and `ink` stays above 5:1 on every token underneath.
  - **Never glass on glass**, and glass turns solid (`canvas` / `ink` / the pastel, no blur) for
    `prefers-reduced-transparency` and `prefers-contrast: more`.
  - **The one shadow:** `shadow-glass` (tokens.json `shadow`), on glass only. Everything else
    stays flat.
- **StatCard headline value and shapes:** an optional big `display` number for the card's
  main total, and the tone's shape kept clear of the text (`components/StatCard/README.md`).
- **List row hover:** a row turns `line` on hover, and its secondary text switches from
  `muted` to `ink-soft` (`muted` on `line` is only 4.38:1; `ink-soft` is 7.4:1), as a
  selected row already does.
- **Icons added** to the `Icon` set, same 24px grid and 1.6px stroke: `alert`, `check`,
  `info`, `menu`, `close`, `store`, `bag`, `utensils`.
- `ChatMessage` (design-system/components/ChatMessage, added 2026-12-17 for FoodBot): the
  person's message on `ink`, the assistant's on `blue` (sessions and channels), safety notes as a
  `warning` Alert under the answer. Icon `chat` (from the original set) added to the app's icons.
- `Chat` (design-system/components/Chat): the role-protected inbox uses token-based contact rows,
  selected conversations, message bubbles, and the existing `Field`, `Button`, and `Alert`.
- `NearbyMap` (design-system/components/NearbyMap): the customer-facing Google Maps map of every
  approved partner, named restaurant/supershop pins, and a link to the existing Search Food page.
  Partner pins open their shop previews; the customer's red pin has an adjacent "You" label and
  stays above partner pins. The partner location picker and admin partner map use Google Maps too.
  Map tiles and attribution remain Google-owned; surrounding controls, markers, cards, and selected
  rows use tokens.

## Accessibility notes

- `ink` / `ink-soft` text passes 4.5:1 on every pastel; `muted` passes on `canvas` and `surface-sunken`.
- Pastels are told apart by meaning and label, never by colour alone: every card has a title.
- `pink-accent` on `ink` is for the active nav item and the search button only.
- `location-red` on `surface` has 5.09:1 contrast and is reserved for the customer location pin.
