# Generate PR Summary

## Process

- Make summaries proportional to change size: simple changes get simple summaries (one sentence), large changes (500+ lines) get larger summaries with bullet points
- Check branch name and use `git diff` to understand changes
- To find the parent branch and get all changes for this branch:
  1. Try `git log --oneline --graph -10` to see the branch structure
  2. Use `git merge-base HEAD main` to find where this branch diverged from main
  3. Then use `git diff $(git merge-base HEAD main)..HEAD` to see all changes in this branch
  4. If that doesn't work, fall back to `git diff main..HEAD` to compare against main trunk

## Writing style guidelines

- Use simple, direct language - avoid flowery or marketing-speak words
- Do not use words like "comprehensive", "consolidated", "discoverability", "optimized", "perfected"
- Don't use bold text for emphasis in bullet points
- Don't add qualifiers like "Major reorganization" or line count statistics unless specifically relevant
- Keep bullet points concise - one clear action per bullet
- Avoid redundant explanations or over-describing obvious actions
- Keep it simple if it's simple (e.g. a small change, a small refactor, a small bug fix, etc.)
- If something is new, say it was "created" or "implemented". If something has been updated, use "updated" or "iterated"
- Pay attention to whether files are new to the repo or existing - use accurate language to reflect this

## Special cases

For large organizational changes that involve moving/restructuring files and directories, include a "Directory structure:" section showing the new organization to help reviewers understand the layout.

## Output format

Make sure to output the summary in _raw markdown format_ as plain text. Do NOT use Claude Code's markdown rendering - instead output the markdown source code inside a code block with triple backticks (```). This ensures the user can copy/paste the raw markdown text directly. For example:

```
## Description

Description text here with **bold** and _italic_ formatting.

### Changes:

- Bullet point 1
- Bullet point 2

The output MUST be inside a code block so it appears as raw text, not rendered markdown.
```
