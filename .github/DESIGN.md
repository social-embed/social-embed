# Design

UI and visual rules for `packages/site` (`social-embed.org`). Prose rules live
in [WRITING.md](WRITING.md).

## The motivated move

Every border, shadow, gradient, badge, icon, and animation must orient the
reader, show state, or guide attention to a primary action. If an element only
exists to make a layout look busy, delete it.

## Rules

- **No monospace eyebrows or tactical furniture.** Do not stamp tracked
  uppercase labels (`BEFORE: STORED IN YOUR DATABASE`) or decorative `<code>`
  tags above sections when a plain sentence-case heading communicates the same
  thing.
- **No context leakage.** Keep build details, audit vocabulary ("CLS guidance"),
  and internal implementation notes out of user-facing product copy.
- **No decorative badges or telemetry dots.** Reserve pills and status markers
  for real state changes (`Deprecated`, `Experimental`, live errors). Do not
  prefix static capability lists with colored dots or label static sidebar
  sections with `try it` / `wc` / `lib` pills.
- **Restrained color, flat surfaces.** Ground layouts in high-contrast slate
  neutrals with indigo as the single deliberate brand accent. Avoid unmotivated
  gradients, drop shadows, and glowing blurs where flat color and 1px hairlines
  work.
- **Hierarchy before boxes.** Separate groups with spacing, typography, and
  hairline dividers rather than wrapping every link or output row in nested
  rounded cards.
- **No emoji decoration.** Do not use emojis in headings, warnings, nav links,
  or provider dropdowns (emojis also break native `<select>` keyboard
  type-ahead). Use monochrome inline SVGs where an icon adds clarity.
  - **Exception (`RerollButton`):** Keep the `🎲` dice icon and its
    indigo-to-purple gradient button styling on the playground reroll control
    (`packages/site/src/components/playground/RerollButton.tsx`) everywhere it
    appears. This is an intentional project preference and is exempt from the
    no-emoji and no-gradient rules.
- **Touch targets and alignment.** Keep all interactive top-nav and playground
  controls at least `44px` on `pointer: coarse` (using absolute `px` rather than
  fluid `rem`), aligned on a shared optical axis without fragile `translateY`
  hacks.
