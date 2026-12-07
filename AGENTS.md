# AGENTS.md

- New features and major changes go on their own branch, not directly on main. Small changes (docs, cleanup, config) can be committed straight to main.
- Before major changes, explain the plan. Keep existing functionality unless a change is needed or requested.
- Run the relevant tests before committing. One commit per change.
- Never claim something was tested without confirming.
- Never commit passwords, API keys, tokens, or other credentials. Update docs when a change affects how the app works, installs, or runs.
- Only merge a branch after I confirm it's reviewed and finished. Merge with `--no-ff`, push, then delete the branch.