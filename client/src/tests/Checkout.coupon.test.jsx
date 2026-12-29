import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

vi.mock("../api/client.js", () => ({
  getCart: vi.fn(() => Promise.resolve({ items: [], total: 0 })), checkout: vi.fn()
}));

import { checkout } from "../api/client.js";
import Checkout from "../pages/Checkout.jsx";

async function fillForm(user, coupon) {
  await user.type(screen.getByTestId("checkout-name"), "Jane Doe");
  await user.type(screen.getByTestId("checkout-country"), "USA");
  await user.type(screen.getByTestId("checkout-city"), "Austin");
  await user.type(screen.getByTestId("checkout-card"), "4111111111111111");
  await user.type(screen.getByTestId("checkout-month"), "12");
  await user.type(screen.getByTestId("checkout-year"), "2030");
  await user.click(screen.getByTestId("shipping-standard"));
  if (coupon) await user.type(screen.getByTestId("coupon-input"), coupon);
}

function setup() {
  render(
    <MemoryRouter>
      <Checkout />
    </MemoryRouter>
  );
  return userEvent.setup();
}

const order = (overrides) => ({ orderId: "ORD-1", subtotal: 799, discount: 0, total: 799, coupon: null, ...overrides });

beforeEach(() => vi.clearAllMocks());

describe("Checkout coupon field", () => {
  it("renders an optional coupon input", () => {
    setup();
    expect(screen.getByLabelText(/coupon \(optional\)/i)).toHaveValue("");
  });

  it("AC1: SAVE10 sends the code and shows the discounted total", async () => {
    checkout.mockResolvedValue(order({ discount: 79.9, total: 719.1, coupon: "SAVE10" }));
    const user = setup();
    await fillForm(user, "SAVE10");
    await user.click(screen.getByTestId("place-order"));

    expect(await screen.findByTestId("order-confirmation")).toBeInTheDocument();
    expect(checkout).toHaveBeenCalledWith(expect.any(String), "SAVE10", "standard");
    expect(screen.getByTestId("order-total")).toHaveTextContent("Total paid: $719.1");
    expect(screen.getByTestId("order-discount")).toHaveTextContent("Coupon SAVE10 applied: -$79.90");
  });

  it("AC2: SAVE20 shows the 20% discounted total", async () => {
    checkout.mockResolvedValue(order({ discount: 159.8, total: 639.2, coupon: "SAVE20" }));
    const user = setup();
    await fillForm(user, "SAVE20");
    await user.click(screen.getByTestId("place-order"));

    expect(await screen.findByTestId("order-total")).toHaveTextContent("$639.2");
  });

  it("AC3: passes a lowercase code through for the server to normalize", async () => {
    checkout.mockResolvedValue(order({ discount: 79.9, total: 719.1, coupon: "SAVE10" }));
    const user = setup();
    await fillForm(user, "save10");
    await user.click(screen.getByTestId("place-order"));

    await screen.findByTestId("order-confirmation");
    expect(checkout).toHaveBeenCalledWith(expect.any(String), "save10", "standard");
    expect(screen.getByTestId("order-total")).toHaveTextContent("$719.1");
  });

  it("AC4: an invalid code shows the error and does not confirm the order", async () => {
    checkout.mockRejectedValue(new Error("Invalid coupon code"));
    const user = setup();
    await fillForm(user, "BADCODE");
    await user.click(screen.getByTestId("place-order"));

    expect(await screen.findByTestId("checkout-error")).toHaveTextContent("Invalid coupon code");
    expect(screen.queryByTestId("order-confirmation")).not.toBeInTheDocument();
    expect(screen.getByTestId("coupon-input")).toHaveValue("BADCODE");
  });

  it("shows a zero discount line when no coupon was used", async () => {
    checkout.mockResolvedValue(order());
    const user = setup();
    await fillForm(user);
    await user.click(screen.getByTestId("place-order"));

    expect(await screen.findByTestId("order-total")).toHaveTextContent("$799");
    expect(screen.getByTestId("order-discount")).toHaveTextContent("Discount: -$0.00");
  });

  it("clears a previous coupon error after a successful retry", async () => {
    checkout
      .mockRejectedValueOnce(new Error("Invalid coupon code"))
      .mockResolvedValueOnce(order({ discount: 79.9, total: 719.1, coupon: "SAVE10" }));
    const user = setup();
    await fillForm(user, "NOPE");
    await user.click(screen.getByTestId("place-order"));
    await screen.findByTestId("checkout-error");

    await user.clear(screen.getByTestId("coupon-input"));
    await user.type(screen.getByTestId("coupon-input"), "SAVE10");
    await user.click(screen.getByTestId("place-order"));

    await waitFor(() => expect(screen.getByTestId("order-confirmation")).toBeInTheDocument());
    expect(screen.queryByTestId("checkout-error")).not.toBeInTheDocument();
  });

  it("does not call the API when required fields are missing", async () => {
    const user = setup();
    await user.type(screen.getByTestId("coupon-input"), "SAVE10");
    await user.click(screen.getByTestId("place-order"));

    expect(await screen.findByTestId("checkout-error")).toHaveTextContent(/required fields/i);
    expect(checkout).not.toHaveBeenCalled();
  });
});
