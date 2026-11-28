# Pull Request Review Policy — CloudL Restaurant

## Blocker conditions
unauthorized payment capture/refund, duplicate financial effects, order/customer data exposure, or webhook/auth bypass.

## Mandatory review
Preserve payment states: initiated, pending, confirmed, failed, refunded, settled. Pending is not settled. Retries/webhooks must be idempotent. SMS is notification, not order/payment source of truth. Never use live payment or SMS integrations in CI.

## Evidence and authority
Report actionable findings by severity with file/line, impact, and reproducible evidence. AI review is advisory. A human owns merge and release decisions. Never weaken CI, branch protection, security controls, or approval gates to make checks pass. Do not auto-merge or deploy.
