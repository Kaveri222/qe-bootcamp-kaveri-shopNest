import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../app.js";

let n = 0;
const newSession = () => `cart-routes-${Date.now()}-${n++}`;
const add = (s, productId, quantity) => request(app).post(`/api/cart/${s}/add`).send({ productId, quantity });

describe("cart routes", () => {
  it("GET returns an empty cart for a new session", async () => {
    const res = await request(app).get(`/api/cart/${newSession()}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [], total: 0 });
  });

  it("add returns enriched items and the total", async () => {
    const res = await add(newSession(), 1, 2);
    expect(res.status).toBe(200);
    expect(res.body.items[0]).toMatchObject({ productId: 1, quantity: 2, name: "Samsung Galaxy S24", price: 799, lineTotal: 1598 });
    expect(res.body.total).toBe(1598);
  });

  it("add defaults a missing quantity to 1", async () => {
    const res = await add(newSession(), 3);
    expect(res.body.items[0].quantity).toBe(1);
  });

  it("add rejects an unknown product with 400", async () => {
    const res = await add(newSession(), 9999, 1);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Product not found");
  });

  it("add rejects a negative quantity with 400", async () => {
    const res = await add(newSession(), 1, -2);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Quantity must be greater than zero");
  });

  it("update changes the quantity", async () => {
    const s = newSession();
    await add(s, 1, 1);
    const res = await request(app).post(`/api/cart/${s}/update`).send({ productId: 1, quantity: 3 });
    expect(res.body.total).toBe(799 * 3);
  });

  it("update with quantity 0 removes the item", async () => {
    const s = newSession();
    await add(s, 1, 1);
    const res = await request(app).post(`/api/cart/${s}/update`).send({ productId: 1, quantity: 0 });
    expect(res.body.items).toEqual([]);
  });

  it("remove deletes only the targeted item", async () => {
    const s = newSession();
    await add(s, 1, 1);
    await add(s, 3, 1);
    const res = await request(app).post(`/api/cart/${s}/remove`).send({ productId: 1 });
    expect(res.body.items.map((i) => i.productId)).toEqual([3]);
    expect(res.body.total).toBe(299);
  });

  it("carts are isolated per session", async () => {
    const a = newSession();
    const b = newSession();
    await add(a, 1, 1);
    const res = await request(app).get(`/api/cart/${b}`);
    expect(res.body.items).toEqual([]);
  });

  describe("checkout response shape", () => {
    it("SAVE20 on multiple items reports subtotal, discount and total consistently", async () => {
      const s = newSession();
      await add(s, 1, 2);
      const res = await request(app).post(`/api/cart/${s}/checkout`).send({ coupon: " save20 ", shippingMethod: "standard" });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ subtotal: 1598, discount: 319.6, total: 1278.4, coupon: "SAVE20" });
      expect(res.body.subtotal - res.body.discount).toBeCloseTo(res.body.total, 2);
    });

    it("whitespace-only coupon is treated as no coupon", async () => {
      const s = newSession();
      await add(s, 3, 1);
      const res = await request(app).post(`/api/cart/${s}/checkout`).send({ coupon: "   ", shippingMethod: "standard" });
      expect(res.body).toMatchObject({ subtotal: 299, discount: 0, total: 299, coupon: null });
    });

    it("null coupon is treated as no coupon", async () => {
      const s = newSession();
      await add(s, 3, 1);
      const res = await request(app).post(`/api/cart/${s}/checkout`).send({ coupon: null, shippingMethod: "standard" });
      expect(res.body).toMatchObject({ discount: 0, coupon: null });
    });

    it("a second checkout of the same session fails with Cart is empty", async () => {
      const s = newSession();
      await add(s, 1, 1);
      await request(app).post(`/api/cart/${s}/checkout`).send({ shippingMethod: "standard" });
      const res = await request(app).post(`/api/cart/${s}/checkout`).send({ shippingMethod: "standard" });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Cart is empty");
    });
  });
});
