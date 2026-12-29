import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../app.js";

let n = 0;
const newSession = () => `coupon-test-${Date.now()}-${n++}`;

async function cartWithGalaxy(sessionId, quantity = 1) {
  await request(app).post(`/api/cart/${sessionId}/add`).send({ productId: 1, quantity });
}

const checkout = (sessionId) => request(app).post(`/api/cart/${sessionId}/checkout`);

describe("POST /api/cart/:sessionId/checkout with coupons", () => {
  it("AC1: SAVE10 on a $799 cart -> 719.1", async () => {
    const s = newSession();
    await cartWithGalaxy(s);
    const res = await checkout(s).send({ coupon: "SAVE10", shippingMethod: "standard" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ subtotal: 799, discount: 79.9, total: 719.1, coupon: "SAVE10" });
    expect(res.body.orderId).toMatch(/^ORD-/);
  });

  it("AC2: SAVE20 on a $799 cart -> 639.2", async () => {
    const s = newSession();
    await cartWithGalaxy(s);
    const res = await checkout(s).send({ coupon: "SAVE20", shippingMethod: "standard" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 639.2, discount: 159.8, coupon: "SAVE20" });
  });

  it("AC3: lowercase code behaves like SAVE10 and is echoed normalized", async () => {
    const s = newSession();
    await cartWithGalaxy(s);
    const res = await checkout(s).send({ coupon: "save10", shippingMethod: "standard" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 719.1, coupon: "SAVE10" });
  });

  it("AC4: invalid code -> 400 and the order is not placed (cart kept)", async () => {
    const s = newSession();
    await cartWithGalaxy(s);
    const res = await checkout(s).send({ coupon: "BADCODE", shippingMethod: "standard" });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Invalid coupon code" });

    const cart = await request(app).get(`/api/cart/${s}`);
    expect(cart.body.items).toHaveLength(1);
    expect(cart.body.total).toBe(799);
  });

  it("no coupon -> full price, null coupon, zero discount", async () => {
    const s = newSession();
    await cartWithGalaxy(s);
    const res = await checkout(s).send({ shippingMethod: "standard" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 799, discount: 0, coupon: null });
  });

  it("blank coupon is treated as no coupon", async () => {
    const s = newSession();
    await cartWithGalaxy(s);
    const res = await checkout(s).send({ coupon: "", shippingMethod: "standard" });
    expect(res.body).toMatchObject({ total: 799, coupon: null });
  });

  it("rejects a request with no body because a shipping method is required", async () => {
    const s = newSession();
    await cartWithGalaxy(s);
    const res = await checkout(s);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Shipping method is required");
  });

  it("rejects a non-string coupon with 400", async () => {
    const s = newSession();
    await cartWithGalaxy(s);
    const res = await checkout(s).send({ coupon: 123, shippingMethod: "standard" });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Invalid coupon code");
  });

  it("empties the cart after a successful discounted checkout", async () => {
    const s = newSession();
    await cartWithGalaxy(s);
    await checkout(s).send({ coupon: "SAVE10", shippingMethod: "standard" });
    const cart = await request(app).get(`/api/cart/${s}`);
    expect(cart.body.items).toEqual([]);
  });

  it("rejects checkout of an empty cart even with a valid coupon", async () => {
    const res = await checkout(newSession()).send({ coupon: "SAVE10", shippingMethod: "standard" });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Cart is empty");
  });

  it("does not stack coupons: a combined code is invalid", async () => {
    const s = newSession();
    await cartWithGalaxy(s, 2);
    const res = await checkout(s).send({ coupon: "SAVE10,SAVE20", shippingMethod: "standard" });
    expect(res.status).toBe(400);
  });

  it("applies the discount to the whole subtotal for multiple units", async () => {
    const s = newSession();
    await cartWithGalaxy(s, 2);
    const res = await checkout(s).send({ coupon: "SAVE10", shippingMethod: "standard" });
    expect(res.body).toMatchObject({ subtotal: 1598, total: 1438.2 });
  });
});
