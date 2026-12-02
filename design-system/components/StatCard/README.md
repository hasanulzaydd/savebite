# StatCard

A pastel card holding one kind of number: a title with a colon, two or three value/caption stats, an optional chart, and one decorative shape.

## Guidelines

- One pastel per meaning on a screen: yellow counts, pink time, olive condition, blue sessions.
- Two to three stats; values in `label`, captions uppercase.
- The shape is decorative and sits behind the content; leave it out if the card is small.
- You provide: `title`, `stats`, optional chart as `children`.

## SaveBite additions

- **Headline value:** an optional `value` shown in `display` (40px) under the title, for the
  card's main total; the breakdown goes in `stats` below it. Use it when the card has no
  chart, so the card isn't mostly empty space.
- **Shape per tone:** yellow = cross, pink = half-round arch (replaces the heart), olive =
  triangle, blue = burst, in the card's deep tone (160px, 224px from 1024px wide). Shapes are
  tilted and partly cut off by the card's edge, never upright and whole: cross 15° at the top,
  arch −14° at the top, triangle −20° at the bottom, burst 12° at the bottom.
- **The whole card is glass:** one frosted surface, its pastel at 65% with a 12px blur, over
  the tilted shape, so the shape shows through blurred across the card. 1px `surface` edge at
  60% and `shadow-glass`. With `prefers-reduced-transparency` or `prefers-contrast: more` it
  becomes solid pastel with no blur (and a `frame` edge for more contrast).
- **All text on the card is `ink`** (captions too): what shows through changes, and `ink`
  stays at least 5:1 on every pastel, deep tone and the canvas.
