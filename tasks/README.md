# Agent task workflow

`TODO → REVIEW → TESTING → DONE`

Put each incoming task in `TODO/` as a Markdown file, for example `001-invite-adult.md`. Keep its filename through the workflow. Move the file between queues so its location is the current status. Keep implementation notes, review findings, and test results in the same file.

## TODO

Pick the highest-priority unblocked task. Take returned tasks first within the same priority, then take the oldest by task ID. Finish an in-flight task before starting another when possible. If a task is blocked, record its dependency and next action before picking up other work. Use an isolated checkout if changes would overlap.

Implement the acceptance criteria, run Prettier on changed files, and run relevant checks available during development. Record the implementation summary, the commit or checkout and base needed to inspect the changes, and any open verification items. Move the task to `REVIEW/`.

## REVIEW

Give the reviewer the task file, acceptance criteria, and intended code diff. Prefer a fresh review context, using Codex's dedicated review mode or a separate reviewer when available. The same model is fine. Ask the reviewer to report actionable bugs, regressions, access-control mistakes, and missing verification, with file and line references where applicable. Check new code against the [code conventions](../docs/ARCHITECTURE.md), including the existing feature layout and server boundaries. The reviewer records findings and leaves code changes to the implementation pass.

Codex CLI supports `/review` interactively and `codex exec review --base <branch>` for branch changes. Pick a diff target that covers the task. If a separate review context is unavailable, do a dedicated pass against the diff and record that it was a self-review. [Codex CLI review commands](https://developers.openai.com/codex/cli/slash-commands) · [Review CLI source](https://github.com/openai/codex/blob/main/codex-rs/exec/src/cli.rs)

Move to `TESTING/` when review has no unresolved blocking findings. Otherwise, record the findings and return the task to `TODO/` as described below.

## TESTING

Verify the reviewed changes. Use the project's configured scripts for the production build and applicable automated checks. Start the built app and test affected UI flows against the task's acceptance criteria when the change has a browser-visible outcome and the app can run. Prefer repeatable Playwright checks where available and verify mobile behavior where relevant. Use dummy data for household flows.

Record commands, results, and browser flows checked. For a check that does not apply, record why. For a required check blocked by missing credentials, infrastructure, or tooling, leave the task in `TESTING/` and record what will unblock it. If checks reveal a defect in the change, record how to reproduce it and return the task to `TODO/`.

## DONE

After review and all applicable acceptance checks pass for the current changes, finalize the task with local Git commits. Follow the [commit rules](../AGENTS.md#commits) and keep each change independently revertible where practical.

1. Check `git status --short` before finalizing. If unrelated staged changes or overlapping edits prevent a task-only commit, use an isolated checkout or record the blocker and keep the task in `TESTING/` until it can be committed safely.
2. Plan the commit boundaries. For each commit, stage only its paths or hunks, inspect `git diff --cached`, and use a short subject such as `feat: invite adults`. Leave the Prettier pre-commit hook enabled. If formatting changes the tested implementation, repeat the affected checks before closing the task.
3. Move the task to `DONE/` and stage its review and test results and any tracked queue removal. For a one-commit task, include the move in that commit. For a split task, make the change commits first and then commit the move as `chore: archive invitation task`. Verify the `DONE/` file is committed and report the task's commit hashes.

If a commit fails or work is interrupted, check Git history for the commits that already succeeded and for the `DONE/` entry. Return an uncommitted task move to `TESTING/`. Undo only the staging done for the failed attempt while preserving edits. Record the blocker and resume from the first unfinished step.

## Rework and resumption

- When review or testing sends a task back, change its priority to `high`, retain the findings and previous results, and write the next concrete fix. Tasks already at `high` retain it and get the returned-task preference over new high-priority work.
- Send each fix through `REVIEW/` and `TESTING/` again so both stages assess the updated changes.
- Checkpoint before and after handoffs. After an interruption, use the task file and current diff to confirm what already happened before repeating commands or moving the task. Record recurring external failures as blockers so the queue can continue without retrying the same failed operation indefinitely.

## Task template

```markdown
# 001 — Short task title

Priority: normal

## Request

Describe the outcome and relevant PRD section.

## Acceptance criteria

- [ ] Describe an observable result.

## Work log

- Implementation and changes to review:
- Review findings or approval:
- Build, automated checks, and UI results:
- Blocker or next action:
```
