# Phase 1 feature retirement

- [x] Remove retired frontend routes, links, screens, components and unused hooks.
- [x] Preserve retained features (typecheck passes).
- [x] Document legacy backend resources (docs/phase1-retired-backend-resources.md).
- [ ] Browser walkthrough of every retained feature (not done).
- [ ] Later: planned backend cleanup of legacy resources.

# Brand styling update

- [x] Apply mauve, dusty rose, off-white and beige through shared design tokens.
- [x] Retain existing typefaces and layouts; refine shared cards and authentication styling.
- [x] Verify light/dark themes and guest navigation at desktop/mobile sizes (signed-in provider/admin screens not exercised).

# Provider check-in fix

- [x] Base answered state on patient replies, not read status; handle save failures on both reply paths.
- [x] Keep provider reads audited; add visible load failures and manual refresh.
- [x] Run seven focused automated tests, typecheck, build check, and signed-out preview check.
- [ ] Verify the complete patient-to-provider flow with signed-in disposable accounts (requires test sessions).

# Journal sharing fix

- [x] Show provider shared-journal retrieval failures and support retry through the existing audited function.
- [x] Allow patients to share and unshare individual entries using the approved narrow trigger-function change.
- [x] Run eight focused journal-sharing tests, typecheck, and guest-browser smoke check.
- [ ] Verify live patient share/unshare and provider retrieval with signed-in disposable accounts (requires test sessions).
