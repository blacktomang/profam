# 019 — Refresh the responsive household shell

Priority: normal

## Request

Update the signed-in household shell for the [pilot screens](../../docs/PRD.md#screens). Use the wordmark from task 018, retain the existing routes and authorization, and update [the design guide](../../design.md) to describe the new shell and palette.

## Acceptance criteria

- [x] Use a near-white main canvas, warm oat highlights, soft peach accents, and dark cocoa actions. Use rounded outlines and comfortable spacing across household pages. Reserve green for details in the mascot art.
- [x] Put the Profam wordmark, household name, and a visible **Sign out** control on one line. Handle long household names at narrow widths while keeping sign-out reachable and the full name available to assistive technology.
- [x] Keep **Home**, **Money**, and **Goals** as labeled bottom navigation on narrow mobile browsers and move the same destinations to the top on desktop. Link Goals to the existing goals section on **This week**. Preserve visible access to the weekly meeting and family settings throughout the household experience.
- [x] Give mobile navigation controls at least 44 by 44 CSS pixels of target area and keep keyboard focus visible. Leave space for mobile browser controls and the device safe area. The bottom navigation must leave the last content item and focused fields reachable.

## Work log

- One near-white canvas token now applies at every width. The cow wordmark, household name, and Sign out share a header. Home, Money, and Goals use a labeled bottom bar on phones and header links on desktop.
- Self-review checked the existing household loader boundary, truncation with full accessible text, keyboard focus, touch targets, and safe-area padding. The Goals anchor announces its current section.
- Production Chrome and emulated-iPhone WebKit checks covered 320, 390, and 1440 CSS pixels, long names, the reachable Sign out control, and navigation visibility while editing. The Chrome run also checked sequential keyboard focus. The live localhost preview showed the same canvas at both widths.
