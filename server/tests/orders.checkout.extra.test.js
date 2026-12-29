import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import app from "../index.js";
import { clearOrders } from "../data/orders.js";

const auth = (id) => ({ Authorization: `Bearer mock-token-${id}` });
const sid = () => `s-${Math.random().toString(36).slice(2)}`;

async function checkout(headers, items, coupon) {
  const session = sid();
  for (const [productId, quantity] of items) {
    await request(app).post(`/api/cart/${session}/add`).send({ productId, quantity });
  }
  return request(app).post(`/api/cart/${session}/checkout`).set(headers).send({ coupon, shippingMethod: "standard" });
}

beforeEach(() => clearOrders());

describe("checkout response", () => {
  it("returns discount and normalised coupon (SAVE10 on 2 x 799)", async () => {
    const res = await checkout(auth(1), [[1, 2]], "SAVE10");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ subtotal: 1598, discount: 159.8, total: 1438.2, coupon: "SAVE10" });
  });

  it("returns discount 0 and null coupon when no coupon is used", async () => {
    const res = await checkout(auth(1), [[3, 1]]);
    expect(res.body).toMatchObject({ subtotal: 299, discount: 0, total: 299, coupon: null });
  });

  it("rejects an empty cart without saving anything", async () => {
    const res = await request(app).post(`/api/cart/${sid()}/checkout`).set(auth(1)).send({ shippingMethod: "standard" });
    expect(res.status).toBe(400);
    const list = await request(app).get("/api/orders").set(auth(1));
    expect(list.body.orders).toEqual([]);
  });

  it("empties the cart after a successful checkout so it cannot be re-submitted", async () => {
    const session = sid();
    await request(app).post(`/api/cart/${session}/add`).send({ productId: 1, quantity: 1 });
    await request(app).post(`/api/cart/${session}/checkout`).set(auth(1)).send({ shippingMethod: "standard" });
    const again = await request(app).post(`/api/cart/${session}/checkout`).set(auth(1)).send({ shippingMethod: "standard" });
    expect(again.status).toBe(400);
    const list = await request(app).get("/api/orders").set(auth(1));
    expect(list.body.orders).toHaveLength(1);
  });
});

describe("order content snapshot", () => {
  it("stores enriched line items with name, image, price and lineTotal", async () => {
    const res = await checkout(auth(1), [[1, 2], [3, 1]]);
    const detail = await request(app).get(`/api/orders/${res.body.orderId}`).set(auth(1));
    expect(detail.body.items).toHaveLength(2);
    expect(detail.body.items[0]).toMatchObject({ productId: 1, quantity: 2, name: "Samsung Galaxy S24", price: 799, lineTotal: 1598 });
    expect(detail.body.items[0].image).toMatch(/^https?:/);
  });

  it("summary itemCount is the sum of quantities, not distinct lines", async () => {
    await checkout(auth(1), [[1, 2], [3, 3]]);
    const list = await request(app).get("/api/orders").set(auth(1));
    expect(list.body.orders[0].itemCount).toBe(5);
  });

  it("list summaries do not leak items or userId", async () => {
    await checkout(auth(1), [[1, 1]]);
    const list = await request(app).get("/api/orders").set(auth(1));
    expect(Object.keys(list.body.orders[0]).sort()).toEqual(["itemCount", "orderId", "placedAt", "total"]);
  });
});

describe("authorization", () => {
  it.each(["Bearer mock-token-999", "Bearer garbage", "mock-token-1"])("rejects %s with 401 on both endpoints", async (header) => {
    const list = await request(app).get("/api/orders").set({ Authorization: header });
    const detail = await request(app).get("/api/orders/ORD-1").set({ Authorization: header });
    expect(list.status).toBe(401);
    expect(detail.status).toBe(401);
    expect(list.body).toEqual({ error: "Authentication required" });
  });

  it("two users with the same cart contents get separate histories", async () => {
    const a = await checkout(auth(1), [[1, 1]]);
    const b = await checkout(auth(2), [[1, 1]]);
    const listA = await request(app).get("/api/orders").set(auth(1));
    const listB = await request(app).get("/api/orders").set(auth(2));
    expect(listA.body.orders.map((o) => o.orderId)).toEqual([a.body.orderId]);
    expect(listB.body.orders.map((o) => o.orderId)).toEqual([b.body.orderId]);
  });
});
