# Quickstart: Fix the engine correctness findings

1. `node --test test/findings.test.js`: every finding test passes; `git log` shows each finding's test commit before its fix commit.
2. `node --test`: everything passes, including the SC-002 and SC-003 checks over every recording.
3. Import `contexts.dsl` in microservices with the CLI and read the view: one `charger` worker, one bus, each read model reached through its owner.
4. Read the PR's recording table: each changed recording names its finding.
