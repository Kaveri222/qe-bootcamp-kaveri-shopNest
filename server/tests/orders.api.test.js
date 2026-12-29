import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import app from "../index.js";
import { clearOrders } from "../data/orders.js";

const auth = (id) => ({ Authorization: `Bearer mock-token-${id}` });
const sid = () => `s-${Math.random().toString(36).slice(2)}`;

async function placeOrder({ headers = {}, coupon, items = [[1, 2]] } = {}) {
  const session = sid();
  for (const [productId, quantity] of items) {
    await request(app).post(`/api/cart/${session}/add`).send({ productId, quantity });
  }
  return request(app).post(`/api/cart/${session}/checkout`).set(headers).send({ coupon, shippingMethod: "standard" });
}

beforeEach(() => clearOrders());

describe("checkout persistence", () => {
  it("persists a logged-in order with items, discount and coupon (AC1)", async () => {
    const res = await placeOrder({ headers: auth(1), coupon: "SAVE10" });
    expect(res.status).toBe(200);
    expect(res.body.discount).toBeGreaterThan(0);

    const detail = await request(app).get(`/api/orders/${res.body.orderId}`).set(auth(1));
    expect(detail.status).toBe(200);
    expect(detail.body).toMatchObject({
      orderId: res.body.orderId,
      userId: 1,
      subtotal: res.body.subtotal,
      discount: res.body.discount,
      total: res.body.total,
      coupon: "SAVE10"
    });
    expect(detail.body.items[0]).toMatchObject({ productId: 1, quantity: 2 });
    expect(typeof detail.body.placedAt).toBe("number");
  });

  it("does not persist guest checkouts (AC3)", async () => {
    const res = await placeOrder();
    expect(res.status).toBe(200);
    const list = await request(app).get("/api/orders").set(auth(1));
    expect(list.body.orders).toEqual([]);
    const detail = await request(app).get(`/api/orders/${res.body.orderId}`).set(auth(1));
    expect(detail.status).toBe(404);
  });

  it("treats an invalid token as a guest checkout", async () => {
    await placeOrder({ headers: { Authorization: "Bearer mock-token-999" } });
    const list = await request(app).get("/api/orders").set(auth(1));
    expect(list.body.orders).toEqual([]);
  });

  it("does not persist when the coupon is invalid", async () => {
    const res = await placeOrder({ headers: auth(1), coupon: "BOGUS" });
    expect(res.status).toBe(400);
    const list = await request(app).get("/api/orders").set(auth(1));
    expect(list.body.orders).toEqual([]);
  });

  it("generates unique order ids for rapid checkouts", async () => {
    const [a, b] = await Promise.all([placeOrder({ headers: auth(1) }), placeOrder({ headers: auth(1) })]);
    expect(a.body.orderId).not.toBe(b.body.orderId);
  });
});

describe("GET /api/orders", () => {
  it("requires authentication", async () => {
    expect((await request(app).get("/api/orders")).status).toBe(401);
    expect((await request(app).get("/api/orders").set({ Authorization: "Bearer nope" })).status).toBe(401);
  });

  it("returns an empty list for a user with no orders (AC4)", async () => {
    const res = await request(app).get("/api/orders").set(auth(2));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ orders: [] });
  });

  it("lists orders newest-first with summary fields (AC1)", async () => {
    const first = await placeOrder({ headers: auth(1), items: [[1, 1]] });
    const second = await placeOrder({ headers: auth(1), items: [[1, 2], [2, 1]] });
    const res = await request(app).get("/api/orders").set(auth(1));
    expect(res.body.orders.map((o) => o.orderId)).toEqual([second.body.orderId, first.body.orderId]);
    expect(res.body.orders[0]).toEqual({
      orderId: second.body.orderId,
      placedAt: expect.any(Number),
      itemCount: 3,
      total: second.body.total
    });
  });

  it("only returns the caller's own orders", async () => {
    await placeOrder({ headers: auth(1) });
    const res = await request(app).get("/api/orders").set(auth(2));
    expect(res.body.orders).toEqual([]);
  });
});

describe("GET /api/orders/:orderId", () => {
  it("requires authentication", async () => {
    expect((await request(app).get("/api/orders/ORD-1")).status).toBe(401);
  });

  it("returns 404 for unknown orders", async () => {
    const res = await request(app).get("/api/orders/ORD-nope").set(auth(1));
    expect(res.status).toBe(404);
    expect(res.body.error).toBe("Order not found");
  });

  it("returns 404 (not 403) for another user's order", async () => {
    const placed = await placeOrder({ headers: auth(1) });
    const res = await request(app).get(`/api/orders/${placed.body.orderId}`).set(auth(2));
    expect(res.status).toBe(404);
  });

  it("detail total matches the checkout confirmation (AC2)", async () => {
    const placed = await placeOrder({ headers: auth(1), coupon: "SAVE20", items: [[1, 1], [2, 2]] });
    const detail = await request(app).get(`/api/orders/${placed.body.orderId}`).set(auth(1));
    expect(detail.body.total).toBe(placed.body.total);
    expect(detail.body.items).toHaveLength(2);
  });
});
