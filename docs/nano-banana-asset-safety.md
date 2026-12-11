# Nano Banana asset-safety boundary

## Current state

Cloud L has no Nano Banana provider integration in this change. This document defines the boundary before any image-generation or image-editing adapter is introduced. No image is uploaded to an external service and no generated asset is published by this policy.

## Protected source assets

The following official identity files are immutable inputs for creative workflows:

- `restaurant/cloud-l-logo.svg` — official Cloud L logo.
- `public/favicon.svg` — official favicon treatment.

Their Git blob identities are pinned in `config/protected-brand-assets.json`. The CI check rejects edits, replacement, deletion or re-encoding of these source files. If the owner ever approves a brand-identity change, it must be handled as a separate explicit brand revision—not by an image-generation workflow.

## Permitted creative workflow

1. Start from an approved creative brief, placement and intended customer action.
2. Use synthetic or rights-cleared non-customer reference material only.
3. Generate a new background, illustration or concept asset; do not ask a model to redraw, regenerate, recolour or edit the logo.
4. Store candidate outputs separately under `public/generated/` (not in protected source paths).
5. Compose the logo and exact copy as separate layers in the final design.
6. Verify menu name, ingredients, ETB price, offer terms and contact details against authorized sources.
7. Label concept food imagery as illustrative. Never represent generated food as an actual Cloud L menu photograph.
8. Obtain owner approval before moving any candidate into a public campaign or product surface.

## Provider gate

A future Nano Banana adapter requires separate approval for the exact provider/model, region, request schema, image retention and training terms, cost, credentials, permitted reference material, output storage and publication process. No automatic generation, paid API call, upload of customer data, or production publishing is authorized here.

## Non-goals

This policy does not change the logo, favicon, wordmark, website design, menu catalogue, order/payment systems or production assets. It does not add a provider SDK or a generation UI.
