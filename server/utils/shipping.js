export const SHIPPING_METHODS = {
  standard: { label: "Standard", cost: 0, window: "5-7 business days" },
  express: { label: "Express", cost: 15, window: "1-2 business days" }
};

export function getShippingMethod(key) {
  if (key === undefined || key === null || key === "") {
    throw new Error("Shipping method is required");
  }
  if (typeof key !== "string" || !Object.hasOwn(SHIPPING_METHODS, key)) {
    throw new Error("Invalid shipping method");
  }
  return SHIPPING_METHODS[key];
}
