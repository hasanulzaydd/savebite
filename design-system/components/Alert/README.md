# Alert

A short message box for form errors, confirmations and status notes. Added for SaveBite.

## Look

- `radius-md`, padding 12px × 16px, `body` text in `ink`, the tone's icon (20px) first.
- Tones (no error colour exists, so the icon and wording carry the meaning):

| Tone | Fill | Icon | Use |
| --- | --- | --- | --- |
| `error` | `pink` | `alert` | Something failed or must be fixed. `role="alert"`. |
| `success` | `olive` | `check` | An action worked ("Application approved"). |
| `info` | `surface-sunken` | `info` | Neutral status ("Your application is being reviewed"). |
| `warning` | `yellow` | `alert` | Needs attention but nothing failed. |

## Guidelines

- Say what happened and what to do next, in one or two sentences.
- Never rely on the fill alone: keep the icon, and start error text with what went wrong.
- You provide: `tone` (default `error`) and the message; render nothing when there is no message.
