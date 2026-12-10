# Family Web App PRD Confirmed Pilot

The first household pilot centers on a weekly family meeting. Adults sign in, the owner sets up and assigns child profiles, and the family reviews shared income, expenses, and one weekly goal per person before saving a short recap.

## Product overview

A private, mobile-friendly web app for one family to keep track of household money, support each other’s goals, and leave the weekly meeting with a clear next step. The pilot should answer a practical question: can the family use this to prepare for, run, and follow up on a real weekly meeting?

## MVP for the family pilot

Onboard adults, track shared money, set one weekly goal per person, and save a short meeting recap. Start with one family workspace, individual adult accounts, manual entries in Indonesian rupiah, and a week running Monday to Sunday in Asia/Jakarta. The owner can add child profiles by display name and assign them to adult members, who can record goals with the children during the meeting.

### Accounts and invitations

The first adult signs up, verifies their email, and creates the family workspace. Members can sign in, sign out, and recover their account.

The family owner sends a role-bound email invitation. The invitee can sign up or sign in and accept with the matching verified address. The owner can see pending and accepted invitations, resend an expired invitation, revoke a pending one, and remove a member.

An invitation expires after seven days. An owner can send a fresh invitation after expiry. Canceling disables the link immediately and preserves the cooldown for that address. Family settings confirms the recipient and the Jakarta deadline before cancellation. Removing an adult ends membership and invalidates outstanding links. Accepting twice produces one membership. An expired, revoked, or mismatched invite shows how to proceed without exposing any family data.

The owner manages invites, membership, and child profile assignments. An active adult member may manage a child profile and its weekly goals when assigned to that profile by the owner. If a member leaves, the owner can hide their profile from new goals and assignments while keeping their earlier activity visible where it was shared. Active adult members can use the shared ledger and weekly meeting. A child profile has a display name and can have a weekly goal, with no sign-in or financial access.

### Shared family ledger

An adult adds a shared income or expense with a date, positive whole-rupiah amount, and short label. Category is optional. Default the date to today in the household timezone.

Both adults can see entries and totals for the selected week. Show money in, money out, and net cash flow. Net cash flow is income minus expenses for the selected period. Show the recorded transactions alongside the totals.

The creator can correct or delete their entry. Both adults see updated totals. Prevent duplicate entries from repeated submission and ask for confirmation before deleting.

The shared ledger contains entries deliberately recorded as shared. A parent can log a contribution or household purchase using a label they are comfortable sharing.

### Weekly goals

Each person can have one family-visible goal per week, with a title and an optional next step. Adults create or update their own goal. An adult assigned to a child profile can create or update a goal on the child's behalf.

The goal owner can add a short update covering what happened, what they learned, what got in the way, and what help would be useful. Status is planned, in progress, or done. Updates and help requests are optional.

If a goal is still open, the owner can set it again next week with a revised next step. The old week retains its goal and update.

Example: “Apply to two remote roles.” The member can record “Sent one application. I need help reviewing my CV before I send the second.”

### Weekly meeting

The owner can set an optional weekday and time in Family settings. Start a meeting on any day to review the last completed Monday–Sunday week in Asia/Jakarta. The meeting view shows the next scheduled day and time and lets adults choose another week.

A timed schedule sends each active adult a recurring calendar invitation with RSVP and a meeting link. The calendar provider handles RSVP replies.

Open the selected week and see its shared money summary, goals, and updates in one view. Adults can open a previous week when a meeting slips.

Use three prompts: What came in and went out? What could we save or earn next week? What did each person learn or need help with?

Save one recap per week with a short summary and one to three optional follow-up actions. Each action has an adult owner and can be marked done. The next meeting shows open actions from previous weeks.

Save the income and expense totals as discussed alongside the recap. If transactions change later, keep those saved figures and show the current figures in the ledger. Adult members can revisit the recap and update action status.

## Screens

| Screen                        | Main action                                 |
| ----------------------------- | ------------------------------------------- |
| Sign up and invite acceptance | Create or join the family                   |
| This week                     | Add a transaction or update a goal          |
| Family money                  | Review or correct entries                   |
| Weekly meeting                | Discuss the week and save the recap         |
| Family settings               | Manage invites, members, and child profiles |

## After the pilot

| Release | Capability               | Smallest useful version                                                                                                                                                                                                                                                                                                                                    |
| ------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Next    | Personal finance         | Each adult records personal income and expenses. Every entry starts private. The owner can share an individual entry with all active adults in the family as read-only, and can make it private again at any time. Shared entries count only in the owner’s personal ledger. To count a household contribution, record it explicitly in the family ledger. |
| Next    | Routines                 | Each member has a simple recurring routine with a title, selected days, optional time, and visibility. Adults manage their own routines and child profiles’ routines. Show today and this week.                                                                                                                                                            |
| Next    | Monthly and yearly goals | Set a due date, add steps, and post progress, obstacles, and help requests. Keep new goals private until the owner shares them. A weekly goal may link to a monthly or yearly goal.                                                                                                                                                                        |
| Later   | Anonymous feedback       | A signed-in member selects another eligible member and writes a specific observation plus an optional suggestion. Start with signed-in adults as senders and recipients. The recipient can acknowledge, accept, or decline, and can add a follow-up action if accepted.                                                                                    |
| Later   | Feedback in the meeting  | Recipients choose whether to bring a takeaway or action into the meeting. The family can review agreed actions and follow up at the next meeting.                                                                                                                                                                                                          |

### Feedback visibility and consent

Only the person receiving the feedback can read the original message, including when the family owner is another member. Family-facing screens, activity, notifications, and responses contain no sender identity. The recipient can choose to share a takeaway or agreed action in the recap. The original message and private reactions remain visible only to the recipient. The recipient can dismiss a message. In a household with two eligible members, a recipient can infer the sender from the eligible-member list. Label the feature “sender hidden” and explain the limit before sending. Child participation is a separate product decision.

### Longer-term workflows

Personal finance. The owner sees whether each entry is private or shared with all active adults in the family. Making an entry private removes visibility for the whole family. Shared family totals and the meeting agenda draw only from the household ledger. Consider read access to per-person totals after the family tries entry-level sharing.

Routines. Editing a routine changes future occurrences. Show routines by person and day. Examples include a child’s bedtime routine or a parent’s reading time. Calendar sync and reminders can follow if the weekly view proves useful.

Longer-term goals. A goal can be as concrete as finishing a book or as open-ended as becoming more patient with the kids. A member can share the goal and decide which next step, blocker, or help request to discuss. When a due date passes, keep the goal open with an overdue indicator and allow the owner to update the plan or date.

Feedback actions. A recipient who accepts feedback can write a concrete action and review date. Example: “Pause before responding when the kids are upset. Check in next Sunday.” Recipients can share that action while keeping the original message private.

## Data and access rules

Core records are accounts, family workspaces, memberships, invitations, child profiles, shared transactions, weekly goals, meeting recaps, and actions. Associate shared records with their family and private records with their owner.

Check membership and role on the server for every family read and mutation. Verify ownership for record edits. Removing a member ends their access immediately, while preserving household records and meeting history. Prior personal shares lose access when the viewer leaves the family.

Prevent a second recap for the same family and week. Save the recap and its initial actions together. Show validation errors beside the relevant fields and keep entered text after a failed save.

Use a managed sign-in flow, HTTPS, and a persistent database. Keep an application backup and run a restore test before relying on the app for household records. Use dummy transactions to test access from a second workspace.

## Build and validate

Onboard. Ship sign-up, sign-in, household creation, email invitations, and membership checks. Verify with two adult accounts and a revoked or expired invite.

Track shared money. Ship manual entries and the selected-week summary. Verify amounts, corrections, empty weeks, and the Sunday-to-Monday boundary.

Run the meeting. Ship weekly goals, recap, and follow-up actions. Verify on two phones that each adult can see shared changes and open the last meeting.

Pilot for two meetings. Look for both adults contributing at least one entry or goal update, at least one follow-up action revisited, and a meeting that can be run from the app in about 15 minutes. Ask which step felt like extra work and which missing feature they would use next.

## Release acceptance

An invited adult joins the correct household. An uninvited account cannot open a shared link or retrieve household records directly.

Two adults see the same income, expense, and net totals after a transaction is corrected. Reloading after a failed or repeated submission does not duplicate a transaction.

Adults can record goals, obstacles, and help requests, including an adult-managed child goal. Creating a fresh goal for the next week preserves the previous week’s goal and update.

A family can open a completed recap, see its recorded totals, and mark a follow-up action done from a later week.

The main actions work in a narrow mobile browser. Every task has a readable empty state, a visible save result, and a recoverable error.
