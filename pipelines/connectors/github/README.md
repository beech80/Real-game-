# GitHub connector

**Status:** reads work through `gh api` (REST). **Owner:** build-release.

Anything that publishes (opening a pull request, commenting, releases) requires an approved human `publish` record (`python -m studio approve <id> --by <name>`). Agents cannot approve; `decide()` refuses when it runs inside an agent. The token comes from the gh login or `GH_TOKEN` in the CI vault, never from the repo.

**Contract test:** `test_github_publish_needs_approval`.
