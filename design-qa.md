# Profam revamp visual QA

The comparison uses signed-in captures of **This week** from the production build. The fixtures include an assigned child’s goal, an adult goal update, shared income, a meeting schedule, a saved recap, and an open follow-up.

| Layout  | Approved reference                                                        | Rendered capture                     | Comparison width |
| ------- | ------------------------------------------------------------------------- | ------------------------------------ | ---------------- |
| Mobile  | [Mobile home](docs/design-references/profam-mobile-home.png), 725×2170    | `populated-home-390.png`, 390×2204   | 390 pixels       |
| Desktop | [Desktop home](docs/design-references/profam-desktop-home.png), 1487×1058 | `populated-home-1440.png`, 1440×1596 | 1000 pixels      |

Production captures used 390×844 and 1440×900 CSS viewports at device scale 1. The comparison images rescale each pair to the same width and align the tops. The mobile capture shows the fixed navigation at the viewport edge within the scrolling page.

## Findings

- **Canvas and palette.** The mobile and desktop edge pixels both measured `#FFFEFC`. Both routes use the same background token. The oat agenda card, peach goal label, cocoa button, and thin warm outlines match the decisions in the design guide.
- **Typography and layout.** Schibsted Grotesk headings and Instrument Sans controls keep the week, goals, and money visually connected. The desktop columns keep the meeting beside goals and money. On mobile the agenda follows money and the button spans the card. The browser checks include 320 CSS pixels and long household names.
- **Responsive fixes.** Large rupiah totals wrap into full-width rows so the minus sign and digit groups stay readable. Larger desktop heading sizes and a wider shell bring the rendered page closer to the desktop reference. The revised populated captures show the final proportions.
- **Artwork.** The cow wordmark is legible at mobile size and has the accessible name Profam. The transparent waving and encouraging poses render cleanly on the canvas. The approved status-based art substitutes for the mockups’ activity illustrations.
- **Copy and controls.** The captures show real fixture data, the Jakarta week, labeled In and Out icons, and separate sections for learning and follow-up. The Goals tab uses the existing full goal section. The mobile agenda and the desktop navigation both work against the local household.

Physical-device checks for expanding browser controls, the software keyboard, and left- and right-handed grip are recorded in task 021. The visual review compares the simulated viewports and the live desktop browser.

final result: passed
