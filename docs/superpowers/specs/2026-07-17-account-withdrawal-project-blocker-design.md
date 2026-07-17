# Account Withdrawal Project Blocker Correction

Date: 2026-07-17

## Problem

The withdrawal API currently blocks every project whose status is not `COMPLETED`,
`FAILED`, or `CANCELLED`. The product exposes only completed project history and does
not provide a usable in-progress project re-entry or cancellation path, so users can be
left unable to resolve the blocker themselves.

## Approved Behavior

- A non-terminal project status does not block account withdrawal.
- A Temporal outbox row actively in `DISPATCHING` remains a short-lived blocker.
- The existing `PROJECT_IN_PROGRESS` blocker code remains stable, but its message becomes
  `프로젝트 작업을 정리하고 있습니다. 잠시 후 다시 시도해 주세요.`
- An active credit reservation remains a short-lived blocker.
- Subscription, refund, and payment blockers remain unchanged.
- Successful withdrawal deletes every owned project graph and Storage prefix through the
  existing asynchronous cleanup, regardless of project status.

## Race Safety

- Project cancellation acquires the account lifecycle fence before locking or mutating the
  project.
- Project command reservation acquires the account lifecycle fence before opening its
  `REQUIRES_NEW` reservation transaction.
- Pending and failed outbox rows continue to be dead-lettered during withdrawal.
- A currently dispatching outbox is not deleted underneath an external Temporal call.

## Repository Scope

- Backend implementation and tests only.
- No Frontend code change: the existing dialog renders server blockers and automatically
  enables withdrawal for `allowed=true, blockers=[]`.
- No DB schema, migration, AI, or API shape change.

## Verification

- Every non-terminal `ProjectStatus` allows withdrawal when no transient operation exists.
- A `DISPATCHING` outbox still blocks with the retry-later message.
- Withdrawal racing project cancellation or command reservation is serialized by the
  lifecycle fence.
- Existing withdrawal cleanup, credit, session, and PostgreSQL tests remain green.
- Production deployment health and withdrawal-check response are verified before a real
  destructive test.
