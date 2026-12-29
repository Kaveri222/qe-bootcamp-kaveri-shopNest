# SHOP-ST-030: Multiple Shipping Options

**User Story:** As a shopper, I want to choose a shipping speed at checkout, so that I can trade off cost against delivery time.

**Status:** Backlog

## Details

- Checkout form gains a required shipping-method selector (e.g. Standard — free or low cost, Express — higher cost), each with a displayed cost and estimated delivery window.
- The selected shipping cost is added to the order total as part of the server-side checkout calculation, applied after coupon/gift-card discounts on the product subtotal.
- Order confirmation itemizes the chosen shipping method and its cost as a separate line from the product subtotal.

## Layers Touched

Frontend (shipping method selector on Checkout, itemized confirmation display) + Backend (shipping cost table, added to total calculation in `POST /api/cart/:sessionId/checkout`).

## Acceptance Criteria

- **AC1:** Selecting Standard vs Express shipping changes the displayed and charged total accordingly.
- **AC2:** Order confirmation shows subtotal, discount, shipping cost, and final total as distinct line items.
- **AC3:** "Place Order" cannot be submitted without a shipping method selected, following the same required-field pattern as the other checkout fields.
