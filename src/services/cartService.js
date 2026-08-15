const store = require("../store");

function getCart(session) {
  if (!session) return [];
  return session.cart;
}

function addItem(session, productId, qty) {
  if (!session) return { error: "No session" };
  const product = store.findProduct(productId);
  if (!product) return { error: "Product not found" };
  const quantity = Number(qty);
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 20 || quantity > product.stock) {
    return { error: "Quantity must be a whole number between 1 and available stock" };
  }
  const existing = session.cart.find((l) => l.productId === product.id);
  if (existing) {
    if (existing.qty + quantity > 20 || existing.qty + quantity > product.stock) return { error: "Quantity exceeds available stock" };
    existing.qty += quantity;
  } else {
    session.cart.push({
      productId: product.id,
      name: product.name,
      price: product.price,
      qty: quantity,
    });
  }
  return { ok: true, cart: session.cart };
}

function updateQty(session, productId, qty) {
  if (!session) return { error: "No session" };
  const line = session.cart.find((l) => l.productId === Number(productId));
  if (!line) return { error: "Item not in cart" };
  const quantity = Number(qty);
  if (!Number.isSafeInteger(quantity) || quantity < 0 || quantity > 20) return { error: "Invalid quantity" };
  if (quantity <= 0) {
    session.cart = session.cart.filter((l) => l.productId !== Number(productId));
  } else {
    line.qty = quantity;
  }
  return { ok: true, cart: session.cart };
}

function clearCart(session) {
  if (session) session.cart = [];
}

function cartTotal(cart) {
  return cart.reduce((sum, line) => sum + line.price * line.qty, 0);
}

function cartCount(cart) {
  return cart.reduce((sum, line) => sum + line.qty, 0);
}

module.exports = {
  getCart,
  addItem,
  updateQty,
  clearCart,
  cartTotal,
  cartCount,
};
