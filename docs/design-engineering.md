# Cloud L — Design Engineering Contract

Follow the portfolio [Design Engineering Standard](https://github.com/yarednegatuassefa-coder/home/blob/main/standards/portfolio-design-engineering.md) and [shared design skill](https://github.com/yarednegatuassefa-coder/home/blob/main/skills/portfolio-design-engineering/SKILL.md). Reuse the existing Emil Kowalski guidance; do not duplicate or indiscriminately install skills.

## Product direction
Mobile-first hospitality commerce. The experience should make menu discovery, customization, cart review, checkout, order tracking and staff fulfilment fast and trustworthy. Keep consumer-facing and staff-facing information architectures distinct.

## Critical interaction semantics
- Payment pending, authorized, failed, refunded and settled are distinct states.
- Order received, accepted, preparing, ready, dispatched, delivered and cancelled must reflect server-confirmed state.
- Never use animation, color or toast copy to imply payment or fulfilment success before authoritative confirmation.
- Prevent duplicate-submit confusion; clearly communicate retry and recovery paths.
- Keep menu availability, delivery fees, estimated times and order status truthful.
- Respect tenant isolation and protect customer names, addresses, contact details, order identifiers and private tracking tokens.

## Evaluation
Measure mobile menu-to-order completion, checkout failure and retry rates, duplicate submissions, order-tracking comprehension, accessibility and real-device performance. Use synthetic accounts/orders for browser review. No production orders, payment calls, customer-data exports or deployment are part of design work.

## Tool selection
- Use **Hallmark** and **Taste Skill** for public landing-page/brand-site work; preserve real menu, pricing, delivery and checkout content/wiring.
- Use **Impeccable** for responsive/accessibility critique and **Emil Kowalski** for purposeful interaction polish.
- Use **GSAP** only for a campaign/marketing sequence with a clear narrative benefit; never to decorate checkout or suggest payment/order success.
- Do not install affectUI in the customer app unless an actual agent-operations interface is part of the product scope.
