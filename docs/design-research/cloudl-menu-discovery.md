# Cloud L food-menu discovery

## Problem and primary action
A guest browsing the food menu should be able to narrow a long list to a relevant food category quickly, while still being able to search by English or Amharic dish name and add an available item to the order.

## Existing constraints
- The food catalogue remains the sole source of displayed prices.
- Sold-out state remains sourced from the existing availability flow; server-side order validation remains authoritative.
- Favorites remain browser-local and optional.
- The three existing food categories, bilingual headings, dish imagery, item IDs and add-to-order contract remain unchanged.
- No synthetic product photography, external assets or new runtime dependencies.

## Interaction specification
- Provide an explicit All dishes filter plus one filter for each existing food category.
- Use native buttons with `aria-pressed`, visible keyboard focus and clear selected styling.
- Compose category filtering with the existing search and favorites-only filters.
- Announce the number of currently visible dishes through a polite live region.
- Preserve the existing no-results and no-favorites messages.
- On narrow screens, allow filter chips to wrap without horizontal page overflow.
- Disable filter transitions when reduced motion is requested.

## Reference principle
[Mobbin](https://mobbin.com/) is used as a high-level reference for progressive narrowing and clear selected states in shipped commerce/menu flows. No screen, artwork, code or proprietary asset is copied. This project does not claim conversion improvement without a measured baseline.

## Verification gates
- Harness preflight, lint, production build, API tests and Playwright E2E.
- Manual desktop/mobile review of filter wrapping, search/category/favorites combinations, keyboard focus and empty states.
- Confirm no change to catalogue prices, sold-out controls, favorite storage or add-to-order payloads.
- No merge or production deployment until review is complete.
