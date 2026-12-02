# Field

A labelled text input, select or textarea for forms. Added for SaveBite.

## Look

- Label above in `small` (12/16), weight 500, `ink`.
- Control on `surface`, 1.5px `frame` border (3:1 on canvas and surface), `radius-md`,
  `body` text in `ink`, placeholder in `muted`, padding 8px × 12px.
- Focus: 2px `ink` border.
- Hint below in `small`, `muted`.
- Error (no error colour exists): 2px `ink` border, `aria-invalid`, and the message below in
  `small` weight 500 `ink`, starting with the `alert` icon (16px). The message says what to fix.

## Guidelines

- Every control has a visible label; never placeholder-only.
- Show the hint until there is an error, then the error replaces it.
- You provide: `id` (also the name), `label`, `value`, `onChange`, optional `hint`, `error`,
  `as` (`input` | `select` | `textarea`).
