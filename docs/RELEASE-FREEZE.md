# KlikNiet Beta — Release Freeze & Triage

**Feature Freeze Date:** TBD (set when P0 items verified)
**Beta Candidate Date:** TBD (set ~1 week after freeze)
**Target:** Internal TestFlight + Google Play Internal Testing

## Allowed Post-Freeze Changes

- Blocker bug fixes (app crash, blank screen, data corruption)
- Critical crash fixes (any unhandled exception)
- Legal/privacy fixes
- Store compliance fixes
- Security vulnerability fixes

## NOT Allowed Post-Freeze

- New features
- UI redesign/changes
- New scan flows
- New backend services
- String changes (unless legal requirement)

## Bug Severity Labels

| Label | Definition | Must Fix Before Beta? |
|-------|-----------|----------------------|
| **blocker** | App crashes, blank screen, scan flow broken, security vuln | Yes |
| **high** | Major feature broken, wrong result, user can't complete flow | Yes |
| **medium** | UI glitch, missing state, cosmetic issue affecting UX | Maybe |
| **low** | Minor visual issue, edge case, string typo | No |
| **nice-to-have** | Enhancement, polish, performance improvement | No |

## Feedback Intake

- Channel: TBD (GitHub issues, TestFlight feedback, or form)
- Issue template: Include device model, OS version, steps to reproduce, expected vs actual behavior

## Triage

- Triage owner: TBD
- Response SLA: 48 hours for blockers, 1 week for high
- Decision process: Triage owner reviews, categorizes, assigns
