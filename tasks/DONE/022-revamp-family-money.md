# 022 — Revamp Family money

Priority: normal

## Request

After tasks 019 and 020, carry the home page design into the dedicated [Family money screen](../../docs/PRD.md#shared-family-ledger). Keep the selected week, totals, and transaction activity easy to scan on phones and desktop.

## Acceptance criteria

- [x] Use the shared shell, light canvas, warm accents, and rounded surfaces. Reuse the home page's In and Out icons with visible labels, plus Net as text and amount.
- [x] Bring the transaction list and the existing add, correction, and delete actions close to the weekly totals. Give the mobile controls usable tap areas and keep desktop transaction details easy to compare.
- [x] Preserve whole-rupiah entry, the Jakarta week selector, edit and delete ownership, delete confirmation, submission retry behavior, and feedback. Show a useful empty state and keep entered text after an error.
- [x] Verify with dummy entries on a narrow mobile viewport and desktop. Check large amounts, an empty week, repeated submission, a correction across a Jakarta week boundary, and immediate agreement between the ledger and home totals.

## Work log

- Moved the transaction form to Family money next to the ledger and totals. The home links straight to the add form. Shared In, Out, and Net totals adapt to large amounts.
- Self-review checked date defaults, own-entry controls, the retry draft key, confirmation, and the total revalidation path.
- Chrome verified large rupiah amounts, empty weeks, correction across the Jakarta week boundary, repeat submission after a lost response, transaction ownership, and delete confirmation.
