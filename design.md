# Profam design

Profam helps adults prepare for their household's weekly conversation. Each screen leads with the week or decision at hand and keeps the relevant actions close to the records.

## Hallmark Dose

Profam uses Hallmark's light Dose direction. Warm paper grounds the app, translucent mint panels hold the weekly overview, and green marks the main actions. A shallow raised edge gives the controls the feel of a physical button. Profam uses this treatment for household money, goals, and recaps.

## Palette

| Name            | Hex       | Use                              |
| --------------- | --------- | -------------------------------- |
| Warm paper      | `#FAF7EF` | App and email backgrounds        |
| Green-black ink | `#0C1C16` | Main text and headings           |
| Dose green      | `#007948` | Primary actions and links        |
| Soft mint       | `#D4F0E0` | Summary panels and email headers |
| Mint            | `#A9E8C6` | Net cash flow and selection      |
| Muted ink       | `#54655D` | Secondary text                   |

## Type and layout

Use Schibsted Grotesk for headings and Instrument Sans for body text and controls. Both fonts are served with the app. Use tabular digits for rupiah amounts. A top bar and four household tabs anchor the mobile layout. Wider screens place related records and actions side by side.

Use a green button for the primary action, a quiet raised surface for secondary actions, and underlined text for links. Keep keyboard focus visible and give touch controls at least 44 pixels of height. Use explicit text alongside status colors. The paper texture and surfaces are static.

## Exports

[Web tokens](apps/web/src/tokens.css) define the palette in OKLCH. The email templates use sRGB equivalents inline and a system font so messages can render without loading web fonts.
