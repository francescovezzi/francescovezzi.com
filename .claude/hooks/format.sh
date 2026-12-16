#!/bin/sh
# Claude Code PostToolUse hook (wired in .claude/settings.json): formats the file
# Claude just wrote or edited with Prettier, so `pnpm check` never fails on formatting.
# Prettier skips ignored paths (.prettierignore, .gitignore) and unknown file types.
# If Prettier can't parse the file, the error goes back to Claude (exit 2) without blocking.

file=$(jq -r '.tool_input.file_path // empty')
[ -n "$file" ] || exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 0

if ! output=$(pnpm exec prettier --write --ignore-unknown "$file" 2>&1); then
  {
    printf 'Prettier could not format %s:\n' "$file"
    printf '%s\n' "$output" | tail -n 20
  } >&2
  exit 2
fi
