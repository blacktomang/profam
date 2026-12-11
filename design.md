# Profam design

Profam helps adults prepare for their household's weekly conversation. Each screen leads with the week or decision at hand and keeps the relevant actions close to the records.

## Approved revamp direction

Use this section for tasks 018–026 and when extending the pilot screens.

- [Mobile home reference](docs/design-references/profam-mobile-home.png) shows the near-white canvas, rounded cards with breathing room, mobile navigation, and the agenda directly below Family money.
- [Desktop home reference](docs/design-references/profam-desktop-home.png) shows the two-column layout and warm palette. Use the lighter mobile canvas on both layouts.

The mockups use dummy content. Follow these decisions when a detail in a mockup differs:

- **Purpose.** This week helps families see how they are doing, share what they learned, and agree on a next step. Lead with goals and shared money. Give the meeting, takeaway, and follow-up a visible place.
- **Responsive layout.** Mobile is a scrollable page with a full-width agenda action just after Family money. Keep Home, Money, and Goals in the bottom navigation. On desktop put those destinations in the header and show the meeting beside goals and money. Keep Family settings reachable and put it after the follow-up on mobile. Keep the visible Sign out control beside the household name and wordmark.
- **Palette.** Use near-white `#FFFEFC` for the main canvas, warm oat for meeting and selection highlights, soft peach for small accents, and dark cocoa for primary actions. Keep goals and money in the same family of cards. Use spacing and thin rounded outlines to separate content.
- **Mascot.** The cow face replaces the “o” in Profam. Start with four production assets: the wordmark and three reusable poses. Planned goals use a waving cow, in-progress goals use an encouraging cow, and done goals use a celebrating cow. The reading and cooking illustrations in the references illustrate possible extras. Goal copy and updates describe each person's progress.
- **Money and text.** Pair the In and Out labels with directional icons. Show Net as text and amount. Use the existing Jakarta week range and omit duplicate date lines. Keep visible text alongside icons and status colors.
- **Other surfaces and email.** Carry the visual treatment through finance, goals, meetings, settings, account and invitation screens, and transactional emails. Email uses system fonts and readable text branding when images are blocked.

## Palette

| Name        | Hex       | Use                                             |
| ----------- | --------- | ----------------------------------------------- |
| Near-white  | `#FFFEFC` | App canvas at every width and email background  |
| Cocoa ink   | `#29170F` | Main text and headings                          |
| Dark cocoa  | `#4A2A1B` | Primary actions and links                       |
| Warm oat    | `#F9EAD5` | Meeting cards, selected tabs, and email headers |
| Soft peach  | `#FBE0D3` | Small labels and status accents                 |
| Muted cocoa | `#6A5044` | Secondary text                                  |

## Type and layout

Use Schibsted Grotesk for headings and Instrument Sans for body text and controls. Both fonts are served with the app. Use tabular digits for rupiah amounts. On narrow screens, labeled navigation stays within thumb reach and yields while a form field has focus. Wider screens put navigation in the header and place related records and actions side by side.

Use cocoa for primary buttons, a thin outline for secondary buttons, and visible text for links and statuses. Keep keyboard focus visible and give touch controls at least 44 pixels of height.

## Transactional email

[Web tokens](apps/web/src/tokens.css) define the palette shared by the app and emails. The [verification and recovery templates](supabase/templates/) and [transactional email renderer](apps/web/src/server/profam-email.server.ts) use inline colors, a fluid table layout, and system fonts. The cow wordmark comes from the configured public app URL and includes a Profam text alternative. Locally delivered invitation and calendar emails use a plain-text wordmark. The call to action stays readable without images.
