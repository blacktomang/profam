# 021 — Verify the responsive home and meeting

Priority: normal

## Request

After tasks 018–020, verify that the new home supports preparing for and running the [pilot family meeting](../../docs/PRD.md#release-acceptance). Use dummy household data and record the results here.

## Acceptance criteria

- [x] Run the configured build, type check, lint, tests, and applicable Playwright checks. Record the commands and browser/device coverage.
- [x] Check the signed-in home at narrow mobile widths, including 320 and 390 CSS pixels, and at desktop width. Test mobile Safari and Chrome with either hand, including when browser controls expand and the software keyboard opens. Verify navigation, sign-out, the week selector, and the in-page agenda. Record any physical-device checks still pending.
- [x] Verify desktop keyboard order and visible focus, understandable money and navigation labels with assistive technology, and readable amounts and controls at browser zoom.
- [x] With a dummy owner, two invited adults, and a separate workspace, verify authorized goal updates, the assigned child's goal, and isolation of household data. Check the home with no goals or meeting schedule and with long household names and large rupiah values.
- [x] Walk through a Jakarta Sunday-to-Monday boundary. Verify that repeated transaction submission avoids duplicates, the agenda opens the intended completed week, a recap and its initial action save together, the action can be completed in a later week, and correcting the ledger leaves the recap's discussed totals intact.

## Work log

- Extended Playwright coverage for the canvas, navigation, and agenda, and for an owner, two invited adults, and a separate workspace. Added a transaction correction from the current week to the preceding Jakarta Sunday.
- The first Chrome pass exposed amount wrapping and the Goals link announcing the current page. Large amounts now use full-width rows and the Goals link announces a current location.
- Passed `pnpm --filter @profam/web build`, `typecheck`, `lint`, and `test` with 10 unit tests. The configured `test:e2e` suite passed all six flows in Chrome and all six in WebKit with the local inbox and Supabase after applying the pinned TanStack patches.
- Measured the common `#FFFEFC` canvas at 320, 390, and 1440 CSS pixels in Chrome and WebKit with an emulated iPhone 13. Verified the layout at the 720 CSS pixels available on a 1440-pixel screen at 200% zoom. Chrome covered keyboard tab order and focus. The live accessibility tree exposed the labeled navigation, In, Out, Net, and the meeting agenda.
- Verified draft retention and deduplication after a lost transaction response, a correction across the Sunday-to-Monday Jakarta boundary, the default completed meeting week, atomic recap and action save, completion of an earlier action, and unchanged discussed totals after a correction. The Jakarta midnight unit tests and the local invitation and calendar SQL fixtures passed.
- WebKit traces showed deleted hydration data during account navigation. The pinned TanStack patches keep hydration and cleanup tied to the document that started them. [TanStack WebKit issue](https://github.com/TanStack/router/issues/9082)
- Physical-device coverage pending includes left- and right-handed use, mobile browser chrome expanding and collapsing, and native software-keyboard behavior in Safari and Chrome. The browser tests verified target sizes and the focus-dependent navigation behavior.
- Rechecked after the copilot work: `pnpm test:e2e` passed all 9 Chrome flows, including the weekly home at phone and desktop widths and isolation across invited adults and a second household. Physical-device Safari and Chrome checks remain pending.
- Rechecked on 30 Dec 2026: `pnpm --filter @profam/web build`, `typecheck`, `lint`, `test` (29 unit tests), and `format:check` passed. Chrome `pnpm test:e2e` passed all 9 flows, including the signed-in home at 320, 390, and 1440 CSS pixels. WebKit `PROFAM_TEST_BROWSER=webkit pnpm test:e2e` also passed all 9 flows on an emulated iPhone 13, covering navigation, sign-out, the week selector, and the in-page agenda. Physical-device coverage still pending: left- and right-handed use, mobile browser chrome expanding and collapsing, and native software-keyboard behavior in Safari and Chrome.
- Rechecked again the same day: Chrome and WebKit Playwright suites each passed 9 flows. Viewport captures at 320, 390, and 1440 CSS pixels kept **Open meeting agenda** clear of the fixed mobile navigation, and Family settings could scroll above that navigation. After shrinking the viewport to 390×480 to stand in for a software keyboard, the focused recap field stayed visible and kept its draft in Chrome and WebKit. A signed-in browser walkthrough changed the week, opened the agenda and meeting room, and signed out. Physical-device checks still pending: left- and right-handed use, expanding mobile browser chrome, and the native software keyboard in Safari and Chrome. No phone was available in this environment.
