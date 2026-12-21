# Security policy

## Reporting a vulnerability
Do not publish exploit details, customer/order/payment records, delivery addresses, credentials or database dumps in public issues or pull requests. Use GitHub's private vulnerability reporting feature when enabled; otherwise contact the repository owner privately through an established private channel. Provide a minimal reproduction using synthetic data.

## Scope and sensitive data
Cloud L handles customer identity, orders, payment state and delivery information. Do not test production payment flows, accounts or customer data without explicit authorization. Never attach secrets, payment credentials or real customer records to a report.

## Response
Reports are prioritized by payment integrity, unauthorized access, customer-data exposure and service availability. Coordinated disclosure is preferred.