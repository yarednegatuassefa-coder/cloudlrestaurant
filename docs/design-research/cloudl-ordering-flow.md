# Cloud L ordering-flow design research

## Problem
Make it easier for a guest to understand the order request flow from cart review to fulfillment choice without implying that an order or payment is already confirmed.

## Primary user and action
A restaurant guest on a phone needs to review a small order, choose pickup/delivery/dine-in, and reach the human-reviewed request form with confidence about what happens next.

## References used

1. [Mobbin](https://mobbin.com/) — shipped product-flow reference library. The relevant evidence is its coverage of real menu, cart, checkout, order-tracking, form, and state patterns. Adapt: clear sequential flow, compact order summary, and explicit status language. Do not copy a named product’s layout or proprietary assets. Mobbin is evidence of shipped patterns, not proof of conversion performance.
2. [Iconly](https://iconly.design/) — editorial library of real app icons. The relevant evidence is its shopping, business, and delivery categories and its reminder that displayed icons belong to their respective owners. Adapt: use the project’s existing text/Unicode affordances or original CSS shapes rather than downloading third-party app icons. Do not reuse brand icons or assets without a license.
3. [60fps](https://60fps.design/) — collection of interaction details from shipped apps. Adapt only a restrained state transition or pressed/selected feedback. Do not animate payment, order confirmation, or operationally authoritative states. Respect reduced motion and keep feedback useful without motion.

## Design decision
Use a compact three-part request path: `Your order` → `How to receive it` → `Review and send`. Keep the existing server contract, fulfillment values, payment semantics, idempotency guard, and human-review copy unchanged. Improve hierarchy and selection feedback with existing CSS and semantic HTML only.

## Constraints and gates

- A submitted request is not a confirmed order or payment.
- Delivery coverage and fee remain server-confirmed.
- Payment methods remain preferences until staff confirms the order and exact total.
- Use synthetic fixtures only during tests.
- Keep checkout usable by keyboard, screen readers, small screens, and reduced-motion users.
- Do not add external icon, font, animation, or runtime dependencies.
