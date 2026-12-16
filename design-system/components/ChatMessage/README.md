# ChatMessage

One message in a conversation with an assistant (SaveBite: FoodBot, M3.7). Added for SaveBite.

## Look

- A bubble with `radius-lg`, padding 12px × 16px, `body` text, `max-width` about 80% of the column.
- **The person's message:** right-aligned, `ink` fill, `on-ink` text, like the other solid-ink
  "mine / selected" surfaces.
- **The assistant's message:** left-aligned, `blue` fill (blue = sessions and channels),
  `ink` text, with the sender name above it in `caption` uppercase `ink-soft` ("FOODBOT").
- Line breaks and indentation in the text are kept (`white-space: pre-wrap`), so numbered and nested steps read as a list.
- A safety note that belongs to an answer sits right under that bubble as an `Alert` with the
  `warning` tone.
- While the assistant is answering, its bubble shows the small `Spinner` and "Thinking…".
- Messages stack with `space-3` between them. Flat: no shadows, no tails.

## Guidelines

- Plain sentences and numbered steps, no emoji, as in the content rules.
- The conversation is a log: wrap it in `role="log"` with `aria-live="polite"`, so screen readers
  hear each new answer. Each bubble starts with a visually hidden "You said" / "FoodBot said".
- The question box under the log is a `Field` (textarea) with one ink primary `Button` ("Ask").
- You provide: `from` (`'user'` or `'assistant'`), `name` for the assistant, and the text.
