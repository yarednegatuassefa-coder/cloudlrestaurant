# Security baseline — Cloud L Restaurant

This repository adopts the portfolio [Security & Resilience Standard](https://github.com/yarednegatuassefa-coder/home/blob/main/standards/portfolio-security-resilience.md), alongside the Cloud L-specific rules in `AGENTS.md`, architecture documents and workflow governance.

## Assets and trust boundaries
Customer identities and contact details, orders, payment references/status, delivery addresses, staff/admin credentials, supplier records and operational data are sensitive. Keep browser, API, database, payment provider, staff and admin trust boundaries explicit.

## Critical controls
- The server is authoritative for prices, discounts, delivery fees, order state and payment state. Never trust client-submitted totals or a success redirect as proof of payment.
- Verify payment provider callbacks/signatures server-side; enforce idempotency and replay protection for order/payment events.
- Separate customer, staff, dispatcher and administrator permissions; check authorization on every protected API and data query.
- Minimize retention and exposure of customer contact and location data; never place it in logs, prompts or external model calls without an approved data contract.
- Keep payment credentials and service secrets server-side. Use least-privilege tokens and separate environments.
- Apply rate limits and abuse controls to authentication, checkout, order creation, tracking and public endpoints.
- AI may classify or draft operational recommendations; it cannot confirm payments, issue refunds, change prices, grant access or deploy without authorized controls.

## Release and recovery
Test payment callback verification, duplicate/replayed events, price tampering, unauthorized staff/admin access, order-state transitions and delivery-fee calculations. Block release on payment integrity or authorization failures. Maintain tested backups, incident procedures and a rollback plan.

## Status
Adoption is in progress. This document is not a security certification; record actual evidence and unresolved risks separately.