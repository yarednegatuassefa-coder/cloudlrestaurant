# Staff voice-note draft foundation

**Status:** Offline policy and schema validation only. Not a live recording, transcription, Gemini, or staff-dashboard feature.

## Intended workflow

An authorized staff member may eventually record an internal operational note. A speech provider may return timestamped transcript segments. The application then validates the transcript, constructs a bounded draft-only model input, validates the model's structured response, and presents it for staff review.

## Current implementation

- `lib/server/voice-note-policy.mjs` validates timestamped segments and trusted staff/source provenance.
- Recorded speech requires a consent reference; manually entered notes do not require recording consent.
- Phone numbers, email addresses, tracking tokens, secrets and account/card identifiers are rejected before a future external model call.
- Claims that assert payment or order authority are rejected.
- Model output is restricted to allowlisted operational categories and fields. Extra fields such as payment status, order status or execution instructions are discarded.
- Every accepted draft requires human review.

## Explicit non-capabilities

This change does not record audio, upload media, call Gemini or another provider, create database records, send customer messages, change menu/order/payment state, or deploy to production. No customer or production data is used.

## Future release gates

1. Confirm staff recording consent and retention policy.
2. Add an authenticated staff route with origin/session checks and bounded upload size.
3. Verify provider API, model identifiers, regional availability, data terms and pricing.
4. Add an explicit staff-triggered transcription action; no background or automatic billable calls.
5. Add a review UI with source timestamps and edit/reject controls.
6. Add persistence only after an approved schema and access-control tests.
7. Evaluate English and Amharic accent/noise performance using synthetic fixtures and consented staff samples.
8. Keep manual notes available if the provider is unavailable.

No provider API key, subscription, external account connection or production data-flow approval is implied by this foundation.
