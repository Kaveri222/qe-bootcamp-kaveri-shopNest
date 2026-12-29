import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";

vi.mock("../api/client.js", () => ({
  getCart: vi.fn(() => Promise.resolve({ items: [], total: 0 })), checkout: vi.fn(), getOrder: vi.fn()
}));

import { checkout, getOrder } from "../api/client.js";
import Checkout from "../pages/Checkout.jsx";
import OrderDetail from "../pages/OrderDetail.jsx";

const fields = {
  "checkout-name": "Jane",
  "checkout-country": "IN",
  "checkout-city": "Pune",
  "checkout-card": "4111111111111111",
  "checkout-month": "12",
  "checkout-year": "2030"
};

async function fill(overrides = {}) {
  const values = { ...fields, ...overrides };
  for (const [id, value] of Object.entries(values)) {
    if (value) await userEvent.type(screen.getByTestId(id), value);
  }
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

describe("Checkout form validation", () => {
  it.each(Object.keys(fields))("shows a required-field error when %s is empty", async (id) => {
    renderCheckout();
    await fill({ [id]: "" });
    expect(screen.getByTestId("checkout-error")).toHaveTextContent("Please fill in all required fields");
    expect(checkout).not.toHaveBeenCalled();
  });

  it.each(["12345678901", "12345678901234567890", "4111abcd11111111"])(
    "rejects card number %s as not 12-19 digits",
    async (card) => {
      renderCheckout();
      await fill({ "checkout-card": card });
      expect(screen.getByTestId("checkout-error")).toHaveTextContent("Card number must be 12-19 digits");
      expect(checkout).not.toHaveBeenCalled();
    }
  );

  it("accepts a card number with spaces", async () => {
    checkout.mockResolvedValue({ orderId: "ORD-7", total: 5 });
    renderCheckout();
    await fill({ "checkout-card": "4111 1111 1111 1111" });
    expect(await screen.findByTestId("order-id")).toHaveTextContent("Order ID: ORD-7");
  });

  it("shows the server error when checkout fails", async () => {
    checkout.mockRejectedValue(new Error("Invalid coupon"));
    renderCheckout();
    await fill();
    expect(await screen.findByTestId("checkout-error")).toHaveTextContent("Invalid coupon");
  });
});

describe("OrderDetail discount line", () => {
  const renderDetail = () =>
    render(
      <MemoryRouter initialEntries={["/orders/ORD-9"]}>
        <Routes>
          <Route path="/orders/:orderId" element={<OrderDetail />} />
        </Routes>
      </MemoryRouter>
    );
  const base = { orderId: "ORD-9", placedAt: 0, items: [], subtotal: 100, total: 90 };

  it("shows the discount without a coupon label when no coupon code is stored", async () => {
    getOrder.mockResolvedValue({ ...base, discount: 10, coupon: null });
    renderDetail();
    expect(await screen.findByTestId("order-detail-discount")).toHaveTextContent(/^Discount: -\$10\.00$/);
  });

  it("hides the discount line when the discount is zero", async () => {
    getOrder.mockResolvedValue({ ...base, total: 100, discount: 0, coupon: null });
    renderDetail();
    expect(await screen.findByTestId("order-detail-total")).toHaveTextContent("Total: $100.00");
    expect(screen.queryByTestId("order-detail-discount")).not.toBeInTheDocument();
  });
});
