export function buildOrder({ orderId, userId, items, subtotal, total, coupon, shippingMethod = null, shippingCost = 0, placedAt = Date.now() }) {
  const discount = Number((subtotal + shippingCost - total).toFixed(2));
  return { orderId, userId, items, subtotal, discount, ...(shippingMethod && { shippingMethod, shippingCost }), total, coupon: coupon || null, placedAt };
}

export function toOrderSummary(order) {
  return {
    orderId: order.orderId,
    placedAt: order.placedAt,
    itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
    total: order.total
  };
}
