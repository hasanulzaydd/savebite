# Checkbox

A single confirm-style checkbox with its label to the right. Added for SaveBite.

## Look

- 16px box, `radius-sm`/4px corners, 1.5px `frame` border on `surface`; checked = `ink` fill
  with an `on-ink` tick (native checkbox with `accent-color: ink`).
- Label in `body`, `ink`, wrapping beside the box.

## Guidelines

- Use for confirmations ("I confirm these details are correct"), not for choosing between options.
- You provide: `checked`, `onChange`, the label text.
