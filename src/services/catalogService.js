const store = require("../store");

function searchProducts(rawInput) {
  const input = (rawInput || "").toString();
  // Catalog search is an in-memory filter over the product list only. There is
  // no database and no query interpreter here — the search term is always
  // treated as a literal substring, never as an expression.
  const catalog = store.listProducts();
  if (input.trim()) {
    const q = input.toLowerCase();
    return catalog.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }
  return catalog;
}

function getProduct(id) {
  return store.findProduct(id);
}

function listAll() {
  return store.listProducts();
}

module.exports = { searchProducts, getProduct, listAll };
