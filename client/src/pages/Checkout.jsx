import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { checkout, getCart } from "../api/client.js";
import { getSessionId, getUser } from "../utils/session.js";
import { notifyCartChanged, nextCartSeq } from "../utils/cartEvents.js";
import { SHIPPING_METHODS } from "../utils/shipping.js";
import { formatMoney } from "../utils/orderFormat.js";

const initialForm = {
  fullName: "",
  country: "",
  city: "",
  cardNumber: "",
  expMonth: "",
  expYear: "",
  coupon: "",
  shippingMethod: ""
};

export default function Checkout() {
  const [form, setForm] = useState(initialForm);
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [subtotal, setSubtotal] = useState(null);
  const loggedIn = Boolean(getUser());
  const shipping = SHIPPING_METHODS[form.shippingMethod];

  useEffect(() => {
    getCart(getSessionId()).then((cart) => setSubtotal(cart.total)).catch(() => {});
  }, []);

  const handleChange = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const handleCheckout = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.fullName || !form.country || !form.city || !form.cardNumber || !form.expMonth || !form.expYear || !form.shippingMethod) {
      setError("Please fill in all required fields");
      return;
    }
    if (!/^\d{12,19}$/.test(form.cardNumber.replace(/\s/g, ""))) {
      setError("Card number must be 12-19 digits");
      return;
    }

    try {
      const seq = nextCartSeq();
      const result = await checkout(getSessionId(), form.coupon, form.shippingMethod);
      setOrder({ ...result, fullName: form.fullName, city: form.city, country: form.country });
      notifyCartChanged({ items: [], total: 0 }, seq);
    } catch (err) {
      setError(err.message);
    }
  };

  if (order) {
    return (
      <div className="page-centered">
        <div className="form-card" data-testid="order-confirmation">
          <h2>Order Confirmed</h2>
          <p data-testid="order-id">Order ID: {order.orderId}</p>
          <p>Ship to: {order.fullName}, {order.city}, {order.country}</p>
          <p data-testid="order-subtotal">Subtotal: {formatMoney(order.subtotal)}</p>
          <p data-testid="order-discount">
            {order.coupon ? `Coupon ${order.coupon} applied` : "Discount"}: -{formatMoney(order.discount)}
          </p>
          <p data-testid="order-shipping">
            Shipping ({SHIPPING_METHODS[order.shippingMethod]?.label}): {formatMoney(order.shippingCost)}
          </p>
          <p data-testid="order-total">Total paid: {formatMoney(order.total)}</p>
          {loggedIn && (
            <Link to={`/orders/${order.orderId}`} data-testid="view-order-link">View in My Orders</Link>
          )}
          <Link to="/" className="btn-back-shopping">Back to shopping</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page-centered" data-testid="checkout-page">
      <div className="form-card">
        <h2>Checkout</h2>
        {!loggedIn && (
          <p data-testid="guest-notice" className="guest-notice">
            You're checking out as a guest. <Link to="/login">Log in</Link> first if you want this order saved to your order history.
          </p>
        )}
        <form onSubmit={handleCheckout} className="checkout-form">
          <label>
            Full Name
            <input data-testid="checkout-name" value={form.fullName} onChange={handleChange("fullName")} />
          </label>
          <label>
            Country
            <input data-testid="checkout-country" value={form.country} onChange={handleChange("country")} />
          </label>
          <label>
            City
            <input data-testid="checkout-city" value={form.city} onChange={handleChange("city")} />
          </label>
          <label>
            Card Number
            <input
              data-testid="checkout-card"
              placeholder="1234 5678 9012 3456"
              value={form.cardNumber}
              onChange={handleChange("cardNumber")}
            />
          </label>
          <div className="checkout-row">
            <label>
              Exp. Month
              <input data-testid="checkout-month" placeholder="MM" value={form.expMonth} onChange={handleChange("expMonth")} />
            </label>
            <label>
              Exp. Year
              <input data-testid="checkout-year" placeholder="YYYY" value={form.expYear} onChange={handleChange("expYear")} />
            </label>
          </div>
          <label>
            Coupon (optional)
            <input data-testid="coupon-input" placeholder="SAVE10" value={form.coupon} onChange={handleChange("coupon")} />
          </label>
          <fieldset className="shipping-options" data-testid="shipping-options">
            <legend>Shipping Method</legend>
            {Object.entries(SHIPPING_METHODS).map(([key, method]) => (
              <label key={key}>
                <input
                  type="radio"
                  name="shippingMethod"
                  data-testid={`shipping-${key}`}
                  value={key}
                  checked={form.shippingMethod === key}
                  onChange={handleChange("shippingMethod")}
                />
                {method.label}: {method.cost ? formatMoney(method.cost) : "Free"} ({method.window})
              </label>
            ))}
          </fieldset>
          {subtotal !== null && (
            <div data-testid="checkout-summary">
              <p data-testid="checkout-subtotal">Subtotal: {formatMoney(subtotal)}</p>
              <p data-testid="checkout-shipping-cost">Shipping: {shipping ? formatMoney(shipping.cost) : "Select a method"}</p>
              <p data-testid="checkout-total">
                <strong>Total before discounts: {formatMoney(subtotal + (shipping?.cost || 0))}</strong>
              </p>
            </div>
          )}
          <button data-testid="place-order" type="submit">Place Order</button>
        </form>
        {error && <p data-testid="checkout-error">{error}</p>}
      </div>
    </div>
  );
}
