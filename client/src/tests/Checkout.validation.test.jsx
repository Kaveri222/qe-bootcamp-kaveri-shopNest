import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

vi.mock("../api/client.js", () => ({
  getCart: vi.fn(() => Promise.resolve({ items: [], total: 0 })), checkout: vi.fn()
}));

import { checkout } from "../api/client.js";
import Checkout from "../pages/Checkout.jsx";

async function fillForm(user, card = "4111111111111111") {
  await user.type(screen.getByTestId("checkout-name"), "Jane Doe");
  await user.type(screen.getByTestId("checkout-country"), "USA");
  await user.type(screen.getByTestId("checkout-city"), "Austin");
  if (card) await user.type(screen.getByTestId("checkout-card"), card);
  await user.type(screen.getByTestId("checkout-month"), "12");
  await user.type(screen.getByTestId("checkout-year"), "2030");
  await user.click(screen.getByTestId("shipping-standard"));
}

function setup() {
  render(
    <MemoryRouter>
      <Checkout />
    </MemoryRouter>
  );
  return userEvent.setup();
}

beforeEach(() => vi.clearAllMocks());

describe("Checkout card validation", () => {
  it.each(["12345678901", "1".repeat(20), "abcd1234efgh5678"])("rejects invalid card %j", async (card) => {
    const user = setup();
    await fillForm(user, card);
    await user.click(screen.getByTestId("place-order"));
    expect(await screen.findByTestId("checkout-error")).toHaveTextContent("Card number must be 12-19 digits");
    expect(checkout).not.toHaveBeenCalled();
  });

  it.each(["1".repeat(12), "1".repeat(19), "4111 1111 1111 1111"])("accepts valid card %j", async (card) => {
    checkout.mockResolvedValue({ orderId: "ORD-1", subtotal: 10, discount: 0, total: 10, coupon: null });
    const user = setup();
    await fillForm(user, card);
    await user.click(screen.getByTestId("place-order"));
    expect(await screen.findByTestId("order-confirmation")).toBeInTheDocument();
  });

  it("shows the shipping details and order id on confirmation", async () => {
    checkout.mockResolvedValue({ orderId: "ORD-42", subtotal: 10, discount: 0, total: 10, coupon: null });
    const user = setup();
    await fillForm(user);
    await user.click(screen.getByTestId("place-order"));
    expect(await screen.findByTestId("order-id")).toHaveTextContent("ORD-42");
    expect(screen.getByText(/Ship to: Jane Doe, Austin, USA/)).toBeInTheDocument();
  });

  it("dispatches a cart-changed event after a successful order", async () => {
    checkout.mockResolvedValue({ orderId: "ORD-1", subtotal: 10, discount: 0, total: 10, coupon: null });
    const handler = vi.fn();
    window.addEventListener("shopnest:cart-changed", handler);
    const user = setup();
    await fillForm(user);
    await user.click(screen.getByTestId("place-order"));
    await screen.findByTestId("order-confirmation");
    window.removeEventListener("shopnest:cart-changed", handler);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0].detail.cart).toEqual({ items: [], total: 0 });
  });

  it("shows the API error for an empty cart", async () => {
    checkout.mockRejectedValue(new Error("Cart is empty"));
    const user = setup();
    await fillForm(user);
    await user.click(screen.getByTestId("place-order"));
    expect(await screen.findByTestId("checkout-error")).toHaveTextContent("Cart is empty");
  });
});
