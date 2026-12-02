# AppShell

The page frame: the ink sidebar for signed-in users and a plain top bar for guests. Added for SaveBite.

## Signed in

- Wide screens (≥1024px): an `ink` sidebar, 192px wide, `radius-lg`, 12px from the window
  edges, full height. Top: the wordmark "SaveBite" in `title`, `on-ink`. Then `NavItem`s for
  the user's role. Bottom: the user's name (`small`, `on-ink`) and role (`on-ink-muted`), then
  "Log out" as a `NavItem` with the `logout` icon.
- Narrow screens: a `canvas` top bar with the wordmark and a dark `IconButton` (`menu`). It
  opens the same sidebar as a drawer over an `ink` 40% scrim; a `close` `IconButton` and Escape
  close it, and so does following a link.
- Content sits on `canvas` to the right of the sidebar.

## Guests

- A `canvas` top bar: wordmark on the left; "Log in" (`ghost` button) and "Sign up" (`primary`
  button) on the right, or "Dashboard" when signed in.

## Glass

- The phone top bar and the guest top bar are sticky `glass` (light) layers: pages scroll
  underneath them.
- The phone menu sheet is `glass-dark` over the `ink` 40% scrim.
- The wide-screen sidebar stays solid `ink`: nothing passes behind it.

## Guidelines

- Sidebar links are only pages that exist for that role. The active link is `pink-accent`.
- No logo mark: the wordmark is plain type.
