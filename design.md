# Profam design

Profam helps adults prepare for their household's weekly conversation. Each screen leads with the week or decision at hand and keeps the relevant actions close to the records.

## Palette

| Name       | Hex       | Use                                              |
| ---------- | --------- | ------------------------------------------------ |
| Blackberry | `#362641` | App header, selected navigation, primary buttons |
| Ink        | `#292332` | Main text and financial figures                  |
| Oat        | `#F7F4F0` | App and email background                         |
| Warm white | `#FFFCF9` | Forms and record surfaces                        |
| Lilac      | `#E8E4F2` | Overview panels and message context              |
| Honey      | `#F1C56E` | The net cash flow figure and small accents       |
| Muted ink  | `#635969` | Secondary text                                   |

## Type and layout

The app uses Aptos, Segoe UI, and system fallbacks. Money uses tabular digits with room for whole rupiah amounts. A top bar, four household tabs, and a single reading column anchor the mobile layouts. Wider screens place related records and actions side by side.

Use a filled blackberry button for the primary action, an outlined surface for secondary actions, and underlined text for links. Keep keyboard focus visible and give touch controls at least 44 pixels of height. Use explicit text alongside feedback colors. The layout has no decorative animation.

## Exports

[Web tokens](apps/web/src/tokens.css) define the palette, type, and shared dimensions. Email templates repeat the relevant colors inline for client compatibility.
