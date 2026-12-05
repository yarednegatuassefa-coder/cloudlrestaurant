# Contributing

Thank you for your interest in improving Cloud L Restaurant.

## Before opening an issue

- Search existing issues and discussions for related reports.
- Do not include customer names, phone numbers, addresses, order details, payment information, credentials, access tokens, or other personal or confidential data.
- Use synthetic examples when describing bugs or proposing tests.

## Development workflow

1. Fork the repository and create a focused branch from `main`.
2. Install dependencies using the package manager and lockfile used by the project.
3. Make the smallest coherent change that addresses the issue.
4. Run the relevant automated tests, type checks, lint checks, and production build available in the repository.
5. Update documentation when behavior, configuration, or operational procedures change.
6. Open a pull request describing the motivation, implementation, verification performed, and any deployment or migration considerations.

## Engineering and product safeguards

- Preserve the separation between customer-facing ordering and staff-authorized order operations.
- Treat an order submission as a request until the applicable staff confirmation workflow accepts it.
- Never represent a payment preference, payment initiation, or unverified callback as confirmed settlement.
- Preserve authorization checks for staff operations and protect private order-tracking capabilities.
- Keep retries safe and idempotent where duplicate requests could create duplicate orders, charges, or operational actions.
- Validate delivery zones, fees, and order totals on trusted server-side paths; do not rely solely on client-side values.
- Do not add real customer or payment data to fixtures, snapshots, logs, prompts, screenshots, or documentation.
- Do not commit secrets or production configuration. Use documented environment-variable placeholders.
- Do not introduce production writes, external integrations, paid services, or deployment changes as part of an unapproved contribution.

## Pull request checklist

- [ ] The change is scoped and its behavior is explained.
- [ ] Relevant tests and checks have been run; results are included in the PR.
- [ ] No real customer data, secrets, or private business information are included.
- [ ] Authorization, order-state, payment-state, and retry behavior remain safe.
- [ ] Documentation and configuration examples are updated where necessary.
- [ ] Any database migration is backward-compatible or includes a clear rollout and rollback plan.

## Security reports

Please do not publish exploitable vulnerabilities or sensitive operational details in a public issue. Contact the repository maintainer privately through GitHub to coordinate responsible disclosure.
