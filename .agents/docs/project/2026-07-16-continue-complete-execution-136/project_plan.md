# Project Plan: 2026-07-16-continue-complete-execution-136

## Hypotheses Considered

### Hypothesis 1: Push-first, no verification
Push all 8 pending commits directly to origin/main without re-running tests or audits. Fastest but riskiest — no guard against last-minute regressions or dirty working tree issues.

### Hypothesis 2: Audit-then-push with finalization
Run test suite + linters + Brakeman to confirm HEAD is clean, push all 8 commits in one operation, verify the remote push succeeded, and update the comprehensive execution log with final status. Balanced due-diligence approach matching the existing audit-first culture of this project.

### Hypothesis 3: Staged push with per-milestone verification gates
Push commits in groups (M1-M3, then M4-M5), verifying at each stage. Over-engineered for 8 atomic commits from a single project session — they share a common baseline and were tested as a unit.

### Selected: Hypothesis 2
The project's execution history demonstrates an audit-before-proceed culture (RuboCop, Brakeman, test suite checks at every milestone). Hypothesis 2 preserves that discipline for the final push while avoiding the overhead of staged pushing. The 8 commits are a single logical unit (the comprehensive-pi-manager-home project plus its 3 remediation rounds) — no value in splitting them.

---

## Milestone 1: Pre-Push Audit & Push

**Intent:** Verify the current HEAD is clean (tests, linters, security), push all 8 pending commits to origin/main, and confirm remote acceptance. This is the single milestone needed — the work is already done; only the push and finalization remain.

### Implementation

#### Backend Work Items
- [ ] **Verify test suite**: Run `bin/rails test` — confirm 55+ tests pass, 0 failures
- [ ] **Verify system tests**: Run `bin/rails test:system` — confirm 13 system tests pass
- [ ] **Run RuboCop**: Run `bin/rubocop` — confirm 0 offenses
- [ ] **Run Brakeman**: Run `bin/brakeman --no-pager` — confirm 0 warnings
- [ ] **Check working tree**: Verify no uncommitted changes (`git status --porcelain` must be empty)
- [ ] **Push commits**: Run `git push origin main` to push 8 pending commits (`56fd9a3..1b3173e`)
- [ ] **Verify push**: Confirm remote HEAD matches local HEAD (`git ls-remote origin HEAD`)

#### Frontend Work Items
- [ ] N/A — backend-only finalization

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Unit | `bin/rails test` (unit + integration) | 42+ tests, 0 failures |
| System | `bin/rails test:system` | 13 tests, 0 failures |
| Lint | `bin/rubocop` | 0 offenses |
| Security | `bin/brakeman --no-pager` | 0 warnings |
| Git | `git push origin main` | Remote accepts all 8 commits |
| Git | `git ls-remote origin HEAD` | Remote SHA matches local HEAD (`1b3173e`) |

### Verification Criteria
- [ ] All unit/integration tests pass (42+, 0 failures)
- [ ] All system tests pass (13, 0 failures)
- [ ] RuboCop reports 0 offenses
- [ ] Brakeman reports 0 warnings
- [ ] Working tree is clean (no uncommitted changes)
- [ ] `git push origin main` succeeds and pushes exactly 8 commits (56fd9a3 through 1b3173e)
- [ ] After push, `git log --oneline origin/main~8..origin/main` shows 8 commits
- [ ] Execution log updated: `execution_log.md` records this milestone as COMPLETE
- [ ] `.agents/docs/project/2026-07-16-continue-complete-execution-136/` directory contains both plan files
