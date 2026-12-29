import { getUser } from "../utils/session.js";

const BASE_URL = "/api";

async function request(path, options = {}) {
  const user = getUser();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(user?.token ? { Authorization: `Bearer ${user.token}` } : {}),
      ...options.headers
    }
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Request failed");
  }
  return data;
}

export const getProducts = (category) =>
  request(`/products${category ? `?category=${category}` : ""}`);

export const getProduct = (id) => request(`/products/${id}`);

export const login = (username, password) =>
  request("/auth/login", { method: "POST", body: JSON.stringify({ username, password }) });

export const signup = (username, password) =>
  request("/auth/signup", { method: "POST", body: JSON.stringify({ username, password }) });

export const forgotPassword = (username) =>
  request("/auth/forgot-password", { method: "POST", body: JSON.stringify({ username }) });

export const resetPassword = (token, newPassword) =>
  request("/auth/reset-password", { method: "POST", body: JSON.stringify({ token, newPassword }) });

export const getCart = (sessionId) => request(`/cart/${sessionId}`);

export const addToCart = (sessionId, productId, quantity = 1) =>
  request(`/cart/${sessionId}/add`, {
    method: "POST",
    body: JSON.stringify({ productId, quantity })
  });

export const removeFromCart = (sessionId, productId) =>
  request(`/cart/${sessionId}/remove`, {
    method: "POST",
    body: JSON.stringify({ productId })
  });

export const checkout = (sessionId, coupon, shippingMethod) =>
  request(`/cart/${sessionId}/checkout`, {
    method: "POST",
    body: JSON.stringify({ coupon, shippingMethod })
  });

export const getReviews = (productId) => request(`/products/${productId}/reviews`);

export const submitReview = (productId, { rating, text }, token) =>
  request(`/products/${productId}/reviews`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ rating, text })
  });

export const getOrders = () => request("/orders");

export const getOrder = (orderId) => request(`/orders/${encodeURIComponent(orderId)}`);
