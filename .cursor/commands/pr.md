# Pull Request

Create or update a pull request for the current branch.

## Instructions

1. **Get current branch**: Run `git branch --show-current`
   - If on `main`, stop and tell the user to switch to a feature branch
2. **Fetch latest from origin**: Run `git fetch origin main` to ensure the local reference to `origin/main` is up to date (workspaces and worktrees may have stale local refs)
3. **Get the diff**: Run `git diff $(git merge-base origin/main HEAD)..HEAD` to compare only the changes introduced by this branch since it diverged from main (not the full tree diff against main, which can include unrelated changes when the branch is behind or has a long history)
4. **Get changed files**: Run `git diff --name-only $(git merge-base origin/main HEAD)..HEAD`
5. **Analyze the diff**: Read the actual diff content to understand what was modified. Do not guess from filenames alone.
6. **Check for existing PR**: Run `gh pr view --json url,title,number 2>/dev/null` to check if a PR already exists for the current branch
7. **Generate a PR description** following the template and guidelines below. The body must end at the Changes section. Do not add any footer, attribution, or "Made with" text.
8. **Write the description to** `tmp/prs/pr-description.md` (overwrite if exists). This file is the canonical source for the PR body.
9. **Create or update the PR** by copying the file directly into the PR body:
   - **If no PR exists**: Run `gh pr create --draft --base main --title "<title>" --body-file tmp/prs/pr-description.md`
   - **If a PR exists**: Run `gh pr edit --title "<title>" --body-file tmp/prs/pr-description.md`
10. **Print the PR link**: Run `gh pr view --json url,number` and output the link as markdown so it renders clickable in chat: `[PR #<number>](<url>)`

## PR Description Template

```
## Summary
[Brief 1-2 sentence summary of what this PR accomplishes and what changed]

## Why
[Brief 1-2 sentences of why this change is important]

## Changes
- [List key changes - don't list files]
- [Include examples of usage or key new classes where helpful]
```

## Guidelines

- **CRITICAL: The PR body must END at the Changes section.** Do not add "Made with Cursor", attribution footers, or any text after the Changes bullets. If you add any such text, the PR will be wrong and you will die.
- **ALWAYS create draft PRs** - Never create an open/non-draft PR
- **Focus on changes on this branch only** - The diff uses merge-base so it only includes commits on this branch since it diverged from main. Ignore intermediate commits when writing; describe the net effect.
- If it is a SMALL change (<50 lines, very straightforward logic), add the "ez" label to the PR
- **Always examine the actual diffs** - Do not make assumptions based solely on filenames
- Describe what the code does NOW after this PR, not how it got there
- Keep the description concise but informative
- **Use factual, simple tone** - avoid embellishing adjectives (e.g., "comprehensive", "robust", "enhanced", "improved")
- State what was done, not how well it was done
- NEVER mention the tooling used to create this PR. DO NOT append "Made with Cursor" or any attribution footer to the PR body
- When referencing sessions, Linear tickets, or other resources that have URLs, use markdown links: `[session 627](https://...)` so readers can click through. Look up the correct URL format for the context (e.g., session links in the app, Linear issue URLs)
- If no changes are found between current branch and main, indicate that and stop
- **PR title format**: If the current branch is associated with a Linear ticket (check the branch name for a ticket ID like `FIF-123`, or use the Linear MCP tools to check), prefix the title with the ticket ID in brackets: `[FIF-123] Add automatic SSE reconnection`. If there is no Linear ticket, just use a concise summary with no prefix. If it is associated with a Sentry issue, use the ID in the same way

## Examples

- ❌ BAD: "First added reconnection, then refactored to extract shared logic, then removed unused params"
- ✅ GOOD: "[FIF-456] Add automatic SSE reconnection via shared hook"
- ✅ GOOD (no ticket): "Add automatic SSE reconnection via shared hook"

- ❌ BAD: "Fixes N+1 issue"
- ✅ GOOD: "[NODE-HONO-52] Fixes N+1 issue in /listAllSessions endpoint"

The PR description should read like documentation of what changed, not a development diary.
