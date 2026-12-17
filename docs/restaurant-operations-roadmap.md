# Cloud L Restaurant Operations — Product Roadmap

This roadmap extends the Cloud L native customer app architecture. It does not authorize building staff workflows into the customer app.

## Product decision

Cloud L will have two distinct product surfaces sharing one backend:

1. **Cloud L Customer App** — native Android and iOS application for customers. This is the first release priority.
2. **Cloud L Restaurant Operations** — staff-facing operational workspace, initially a responsive web/tablet application (PWA), not a second native mobile app.

The existing Cloud L website remains available. Customer, staff, and public website clients must use the same authoritative backend and business records.

## Why staff operations should not be built into the customer app

Customer and staff workflows have different security boundaries, users, navigation, availability requirements, and release cycles. Combining them creates unnecessary complexity and increases the risk of exposing staff functions or customer data.

Do not place staff login, kitchen controls, cash handling, inventory adjustments, or management reporting inside the customer application.

## Build order

### Phase 0 — foundations now

While building the customer app:

- Preserve clear separation between customer-facing and staff-facing API permissions.
- Keep order status transitions server-authoritative and auditable.
- Preserve order event history and payment reconciliation records.
- Design role-based access control for owner/manager, cashier/front-of-house, kitchen, and inventory/purchasing roles.
- Ensure customer endpoints return only customer-safe fields.
- Ensure staff endpoints require authenticated staff identity, tenant/restaurant scope, role authorization, and audit logging.
- Keep payment gateway integration behind a server-side provider adapter.

This is architectural preparation, not a reason to delay the customer MVP.

### Phase 1 — customer app MVP

- Browse the server-authoritative menu and availability.
- Build cart and guest checkout.
- Submit orders through the existing validated order API.
- Support pickup, delivery, and dine-in only where the backend operational workflow can fulfill them.
- Provide private order tracking.
- Display only payment methods enabled by the backend.

### Phase 2 — restaurant order operations

Build the staff workspace as a responsive tablet-first PWA:

- Staff authentication and role-based permissions.
- Live incoming order queue.
- Accept, reject, clarify, and update orders according to permitted transitions.
- Kitchen Display System with preparation queues and elapsed-time indicators.
- Ready-for-pickup and dispatch handoff.
- Dine-in table status and table-to-order association.
- Auditable order event timeline.
- Operational alerts and controlled manual refresh/reconnection behavior.

A dedicated kitchen display mode can run on a fixed tablet or browser screen. It must not expose customer phone numbers or payment details unnecessarily.

### Phase 3 — management and back-office operations

- POS workflows and cashier shift opening/closing.
- Cash, transfer, and gateway settlement reconciliation.
- Menu and price administration with approval/audit trail.
- Inventory, recipes, stock movements, wastage, and reorder controls.
- Supplier and purchasing workflows.
- Staff profiles, shifts, attendance, and permissions.
- Sales, product mix, service-time, void/refund, and stock variance reports.

Do not claim full accounting, payroll, or inventory control until the relevant workflows and controls are implemented and tested.

## Dine-in decision

The existing customer website already exposes dine-in as a fulfillment option. Keep dine-in in the customer app only if staff can reliably identify and serve those orders.

For the first iteration, a dine-in customer order should require an unambiguous table identifier or an explicit staff handoff procedure. Do not present table service as fully operational until the staff order queue and table workflow are available.

## ArifPay decision

ArifPay merchant onboarding is pending approval. Do not build or simulate a live ArifPay payment flow yet.

Prepare a server-side payment-provider interface, but initially expose only the payment methods actually configured and enabled by the backend. After ArifPay approval, obtain official integration documentation and credentials, implement server-side payment initiation and verified callbacks, reconcile payment events idempotently, and test sandbox/production behavior before enabling it for customers.

A customer selecting a payment method, returning from a gateway, or entering a reference is not proof of settlement. Only verified server-side evidence can change payment status.

## Release and governance principles

- Customer app and staff workspace are separate clients with separate access policies.
- The server is authoritative for prices, availability, order state, payment state, and permissions.
- Every sensitive staff action must be authorized server-side and auditable.
- No client can directly edit database records or bypass order transition rules.
- Build the staff workspace after the customer MVP, but include its security and data-model requirements in the foundation now.
