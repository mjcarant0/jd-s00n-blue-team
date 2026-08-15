const store = require("../store");

const MAX_QTY = 9999;

function getCart(session) {
  if (!session) return [];
  return session.cart;
}

function addItem(session, productId, qty) {
  if (!session) return { error: "No session" };
  const product = store.findProduct(productId);
  if (!product) return { error: "Product not found" };
  let quantity = Number(qty);
  if (!Number.isFinite(quantity) || quantity < 1) quantity = 1;
  quantity = Math.min(Math.floor(quantity), Math.min(MAX_QTY, product.stock || MAX_QTY));
  if (quantity < 1) return { error: "Out of stock" };
  const existing = session.cart.find((l) => l.productId === product.id);
  if (existing) {
    existing.qty = Math.min(existing.qty + quantity, Math.min(MAX_QTY, product.stock || MAX_QTY));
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
  if (!Number.isFinite(quantity) || quantity <= 0) {
    session.cart = session.cart.filter((l) => l.productId !== Number(productId));
    return { ok: true, cart: session.cart };
  }
  const product = store.findProduct(productId);
  const cap = product ? Math.min(MAX_QTY, product.stock || MAX_QTY) : MAX_QTY;
  line.qty = Math.min(Math.floor(quantity), cap);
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