import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

vi.mock("../api/client.js", () => ({
  getCart: vi.fn(() => Promise.resolve({ items: [], total: 0 })), checkout: vi.fn()
}));

import { checkout } from "../api/client.js";
import Checkout from "../pages/Checkout.jsx";
import { setUser } from "../utils/session.js";

async function fillAndSubmit() {
  await userEvent.type(screen.getByTestId("checkout-name"), "Jane");
  await userEvent.type(screen.getByTestId("checkout-country"), "IN");
  await userEvent.type(screen.getByTestId("checkout-city"), "Pune");
  await userEvent.type(screen.getByTestId("checkout-card"), "4111111111111111");
  await userEvent.type(screen.getByTestId("checkout-month"), "12");
  await userEvent.type(screen.getByTestId("checkout-year"), "2030");
  await userEvent.click(screen.getByTestId("shipping-standard"));
  await userEvent.click(screen.getByTestId("place-order"));
}

const renderCheckout = () =>
  render(
    <MemoryRouter>
      <Checkout />
    </MemoryRouter>
  );

beforeEach(() => vi.clearAllMocks());

describe("Checkout order history integration", () => {
  it("warns guests that the order will not be saved (AC3)", () => {
    renderCheckout();
    expect(screen.getByTestId("guest-notice")).toHaveTextContent(/order history/i);
  });

  it("hides the guest notice when logged in", () => {
    setUser({ id: 1, username: "testuser", token: "mock-token-1" });
    renderCheckout();
    expect(screen.queryByTestId("guest-notice")).not.toBeInTheDocument();
  });

  it("links to the saved order after a logged-in checkout", async () => {
    setUser({ id: 1, username: "testuser", token: "mock-token-1" });
    checkout.mockResolvedValue({ orderId: "ORD-5", subtotal: 10, discount: 0, total: 10, coupon: null });
    renderCheckout();
    await fillAndSubmit();
    expect(await screen.findByTestId("view-order-link")).toHaveAttribute("href", "/orders/ORD-5");
  });

  it("does not link to order history after a guest checkout", async () => {
    checkout.mockResolvedValue({ orderId: "ORD-6", subtotal: 10, discount: 0, total: 10, coupon: null });
    renderCheckout();
    await fillAndSubmit();
    expect(await screen.findByTestId("order-confirmation")).toBeInTheDocument();
    expect(screen.queryByTestId("view-order-link")).not.toBeInTheDocument();
  });
});
