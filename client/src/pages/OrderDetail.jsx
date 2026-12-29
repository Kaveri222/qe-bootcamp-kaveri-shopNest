import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getOrder } from "../api/client.js";
import { formatOrderDate, formatMoney } from "../utils/orderFormat.js";
import { SHIPPING_METHODS } from "../utils/shipping.js";

export default function OrderDetail() {
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getOrder(orderId)
      .then(setOrder)
      .catch((err) => setError(err.message));
  }, [orderId]);

  return (
    <div data-testid="order-detail-page">
      <Link to="/orders">&larr; Back to orders</Link>
      {error && <p data-testid="order-detail-error">{error}</p>}
      {!error && !order && <p data-testid="order-detail-loading">Loading order...</p>}
      {order && (
        <>
          <h2 data-testid="order-detail-id">{order.orderId}</h2>
          <p data-testid="order-detail-date">Placed on {formatOrderDate(order.placedAt)}</p>
          <ul className="cart-list" data-testid="order-detail-items">
            {order.items.map((item) => (
              <li key={item.productId} data-testid={`order-item-${item.productId}`}>
                <div className="cart-item-info">
                  <img src={item.image} alt={item.name} className="cart-item-thumb" />
                  <div>
                    <p className="cart-item-name">{item.name}</p>
                    <p className="cart-item-meta">
                      {formatMoney(item.price)} &times; {item.quantity} = <strong>{formatMoney(item.lineTotal)}</strong>
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <p data-testid="order-detail-subtotal">Subtotal: {formatMoney(order.subtotal)}</p>
          {order.discount > 0 && (
            <p data-testid="order-detail-discount">
              Discount{order.coupon ? ` (${order.coupon})` : ""}: -{formatMoney(order.discount)}
            </p>
          )}
          {order.shippingMethod && (
            <p data-testid="order-detail-shipping">
              Shipping ({SHIPPING_METHODS[order.shippingMethod]?.label}): {formatMoney(order.shippingCost)}
            </p>
          )}
          <p data-testid="order-detail-total"><strong>Total: {formatMoney(order.total)}</strong></p>
        </>
      )}
    </div>
  );
}
