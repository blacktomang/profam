# 020 — Rebuild the This week home

Priority: normal

## Request

After tasks 018 and 019, make **This week** a starting point for the [weekly family meeting](../../docs/PRD.md#weekly-meeting). Help adults review family goals and shared money, revisit what the family learned, and see what to do next.

## Acceptance criteria

- [x] Organize the home around **How are we doing?**, **What did we learn?**, and **What are we doing next?**. Reuse existing weekly goals, goal updates, ledger totals, recap information, and follow-up actions. Show concise, useful empty states for missing records.
- [x] Show goal progress in text alongside the matching cow pose from task 018. Preserve adult permissions to edit their own goals and manage an assigned child's goals. Child profiles have no sign-in or financial access.
- [x] Show the selected week's **In**, **Out**, and **Net** in whole rupiah, with a clear **Add transaction** shortcut. Pair In and Out with directional icons and visible text. Use the word and amount for Net. Keep decorative icons out of the accessible name and keep wide currency values readable on narrow screens.
- [x] On mobile, place the family meeting card immediately after **Family money**, with the schedule when one exists and a full-width **Open meeting agenda** action in the scrollable page. Keep the agenda outside the bottom navigation and preserve the completed Jakarta week as the default when starting a meeting.
- [x] On desktop, show goals and money in the main column and the meeting, takeaway, and follow-up beside them. Keep **Family settings** discoverable. Reflow to one column without changing the content or permissions.
- [x] Use the existing Jakarta week selector, transaction submission, and recap behavior. A saved recap continues to show the totals discussed even if the ledger changes later.

## Work log

- Rebuilt This week around goal progress, shared money, the agenda, a takeaway, and an open follow-up. The home uses current household data and respects the selected Jakarta week. The agenda opens the last completed week.
- Self-review checked membership before home reads, existing goal permissions, stable snapshot behavior, and placement of the agenda below money on mobile and alongside money on desktop.
- Chrome and WebKit exercised formatted totals and the agenda link at narrow and desktop widths, including empty and populated home states. Current ledger amounts and saved meeting totals were verified independently.
