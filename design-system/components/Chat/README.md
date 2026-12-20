# Chat

A role-protected text conversation between a customer and a food partner, or either role and an
admin. Store messages in MongoDB and refresh the open thread periodically; do not imply instant
delivery. Admin messages are presented as **SaveBite**.

## Structure

- Add a Messages item to each signed-in role's sidebar.
- Keep contact search and recent conversations in a `surface` panel; resting contact rows use
  `surface-sunken` and the selected conversation uses `pink`.
- Place the active conversation beside the contact list on wide screens and below it on narrow
  screens.
- Use `ink` for the sender's message bubble and `surface-sunken` for received messages. Keep all
  message text legible and show the sender's name and time.
- Compose with the existing `Field` and `Button`; show request failures with the existing `Alert`.
- No message attachments or unread indicators are implied.

## Accessibility

- Use a labeled contact search, keyboard-operable contact buttons, and a named conversation region.
- Announce message updates politely without stealing focus.
- Identify speakers by name; admin's visible name is always SaveBite.

See `preview.html` for a token-based structural example.
