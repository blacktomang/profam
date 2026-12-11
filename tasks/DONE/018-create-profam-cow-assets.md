# 018 — Create the Profam cow assets

Priority: normal

## Request

Create a four-asset set for the [weekly goals](../../docs/PRD.md#weekly-goals) and the Profam wordmark. Use one friendly cow with consistent markings and a green scarf across the illustrated poses. Task 019 will use the wordmark, and task 020 will use the goal poses.

## Acceptance criteria

- [x] Ship one wordmark asset with the cow face replacing the only “o” in Profam, plus three reusable illustrations: waving, encouraging, and celebrating.
- [x] Keep the wordmark legible at mobile header size. Its accessible name is “Profam”. Prepare the goal illustrations to work on a near-white background.
- [x] Map the illustrations to the existing goal statuses: planned uses waving, in progress uses encouraging, and done uses celebrating. When there is no goal, use the waving pose if an illustration is shown.
- [x] Use the same status pose for goals such as reading together, quitting smoking, or making time for oneself. The goal title and update carry the personal context. Activity-specific artwork and automatic interpretation of goal text are outside this task.

## Work log

- Added four transparent WebP assets and the reusable wordmark and goal-pose components.
- Self-review checked the accessible name, decorative pose labels, and exhaustive status mapping. The cow component takes a status and defaults to the waving pose.
- Production build and type check passed. Chrome rendered the wordmark and the goal illustration in the signed-in home at 320, 390, and desktop widths. Reviewed all three exported poses against the source sheet.
