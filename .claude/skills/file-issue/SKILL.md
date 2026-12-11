---
name: file-issue
description: File a complete Linear issue in the AwardBro project (team BAR), with every field filled in. Use when asked to file, open, create or log an issue or ticket, or when work turns up something that needs its own issue.
argument-hint: what the issue is about
---

# File a complete AwardBro issue

Every issue is filed complete: never a skeleton.

## Before filing

- Does it need its own issue? Small fixes related to the change in progress go in the current PR instead, even if the problem was there before. File an issue only for separate scope, a schema change, a large refactor, or work that waits on something else.
- Search first (`list_issues` with a `query`, team BAR) so it isn't a duplicate.

## Fields

- **team** BAR, **project** AwardBro (P-BAR-1), **assignee** `me`.
- **milestone**, never empty:
  - by topic, to the open numbered milestone it belongs to (`list_milestones`)
  - upkeep with no end (dependency upgrades waiting on outside releases, Dependabot follow-ups, housekeeping) → **Maintenance**
  - bugs, follow-ups and anything unclear → the lowest-numbered open milestone
- **state:** Backlog, unless it's being worked on now (In Progress) or is one of the next few (Todo).
- **priority**, and one **label**: Bug, Improvement or Feature.
- **Waiting on something outside the project** (an upstream release and so on): Backlog, the `Blocked` label, and a WARNING callout at the top saying what blocks it and when that was checked. There is no Blocked status.
- **relations:** `relatedTo` the issue or PR it came from; `blockedBy` and `parentId` where they apply.
- No estimates.

## Description

1. What's wrong or missing, and why it matters, in a few short sentences. An example if it helps.
2. `## Done when`: a list of checkable outcomes.
3. A collapsible Agent notes section for the person or agent who picks it up: the code locations, the root cause, the suggested approach.

   ```
   >>> Agent notes

   ...

   >>>
   ```

Compare with a recent complete issue (for example BAR-85) if unsure. Give the user the issue's ID and link.
