import { Router } from "express";
import { addToCart, removeFromCart, updateQuantity, calculateTotal, applyDiscount } from "../utils/cart.js";
import { getProductById } from "../data/products.js";
import { getUserIdFromAuthHeader } from "../utils/auth.js";
import { buildOrder } from "../utils/orders.js";
import { saveOrder } from "../data/orders.js";
import { getShippingMethod } from "../utils/shipping.js";

const router = Router();

const sessionCarts = {};
let orderSeq = 0;

function getCart(sessionId) {
  if (!sessionCarts[sessionId]) {
    sessionCarts[sessionId] = [];
  }
  return sessionCarts[sessionId];
}

function enrichCart(cart) {
  return cart.map((item) => {
    const product = getProductById(item.productId);
    return {
      productId: item.productId,
      quantity: item.quantity,
      name: product?.name || "Unknown product",
      image: product?.image || "",
      price: product?.price || 0,
      lineTotal: (product?.price || 0) * item.quantity
    };
  });
}

router.get("/:sessionId", (req, res) => {
  const cart = getCart(req.params.sessionId);
  res.json({ items: enrichCart(cart), total: calculateTotal(cart) });
});

router.post("/:sessionId/add", (req, res) => {
  const { productId, quantity } = req.body;
  try {
    const cart = addToCart(getCart(req.params.sessionId), productId, quantity || 1);
    res.json({ items: enrichCart(cart), total: calculateTotal(cart) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post("/:sessionId/remove", (req, res) => {
  const { productId } = req.body;
  const cart = removeFromCart(getCart(req.params.sessionId), productId);
  sessionCarts[req.params.sessionId] = cart;
  res.json({ items: enrichCart(cart), total: calculateTotal(cart) });
});

router.post("/:sessionId/update", (req, res) => {
  const { productId, quantity } = req.body;
  const cart = updateQuantity(getCart(req.params.sessionId), productId, quantity);
  sessionCarts[req.params.sessionId] = cart;
  res.json({ items: enrichCart(cart), total: calculateTotal(cart) });
});

router.post("/:sessionId/checkout", (req, res) => {
  const { coupon, shippingMethod } = req.body || {};
  const cart = getCart(req.params.sessionId);
  if (cart.length === 0) {
    return res.status(400).json({ error: "Cart is empty" });
  }
  try {
    const subtotal = calculateTotal(cart);
    const shippingCost = getShippingMethod(shippingMethod).cost;
    // Shipping is added after the discount, so coupons only reduce the product subtotal.
    const total = Number((applyDiscount(subtotal, coupon) + shippingCost).toFixed(2));
    const couponCode = typeof coupon === "string" ? coupon.trim().toUpperCase() : "";
    const orderId = `ORD-${Date.now()}-${++orderSeq}`;
    const userId = getUserIdFromAuthHeader(req.headers.authorization);
    // Guest checkouts (no valid token) are not persisted and never appear in Order History.
    const order = buildOrder({ orderId, userId, items: enrichCart(cart), subtotal, total, coupon: couponCode, shippingMethod, shippingCost });
    if (userId !== null) saveOrder(order);
    sessionCarts[req.params.sessionId] = [];
    res.json({ orderId, subtotal, discount: order.discount, shippingMethod, shippingCost, total, coupon: order.coupon });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
