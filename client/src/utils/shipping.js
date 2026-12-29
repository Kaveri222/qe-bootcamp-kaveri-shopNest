// Mirrors server/utils/shipping.js, which is what actually gets charged.
export const SHIPPING_METHODS = {
  standard: { label: "Standard", cost: 0, window: "5-7 business days" },
  express: { label: "Express", cost: 15, window: "1-2 business days" }
};
