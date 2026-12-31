import { useEffect, useMemo, useState } from "react";
import { Search, Plus, Minus, ShoppingCart, Package, RefreshCw, X, ImageOff } from "lucide-react";
import { supabaseUrl, supabasePublishableKey } from "../lib/supabaseConfig";
import "./ProductWorkspace.css";

async function readTable(table, query) {
  const response = await fetch(`${supabaseUrl}/rest/v1/${table}?${query}`, {
    headers: {
      apikey: supabasePublishableKey,
      Accept: "application/json",
    },
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(body?.message || body?.hint || `Could not load ${table} (${response.status})`);
  }
  return body || [];
}

async function fetchCatalogue() {
  const [products, categories, imageRows] = await Promise.all([
    readTable(
      "products",
      "select=id,name,sku,barcode,retail_price,promotional_price,category_id,short_description,unit_of_measure&is_active=eq.true&status=eq.ACTIVE&order=name.asc&limit=1000"
    ),
    readTable("categories", "select=id,name&is_active=eq.true&order=sort_order.asc,name.asc&limit=500"),
    readTable(
      "product_images",
      "select=product_id,image_url,is_primary,sort_order&order=is_primary.desc,sort_order.asc&limit=2000"
    ),
  ]);
  const images = {};
  for (const image of imageRows) {
    if (image.image_url && (!images[image.product_id] || image.is_primary)) {
      images[image.product_id] = image.image_url;
    }
  }
  return { products, categories, images };
}

const money = (value) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

export default function ProductWorkspace({ mode = "pos" }) {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [images, setImages] = useState({});
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadCatalogue = async () => {
    setLoading(true);
    setError("");
    try {
      const catalogue = await fetchCatalogue();
      setProducts(catalogue.products);
      setCategories(catalogue.categories);
      setImages(catalogue.images);
    } catch (err) {
      setError(err.message || "Unable to connect to the product catalogue.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    fetchCatalogue()
      .then((catalogue) => {
        if (!cancelled) {
          setProducts(catalogue.products);
          setCategories(catalogue.categories);
          setImages(catalogue.images);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || "Unable to connect to the product catalogue.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const visibleProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory = category === "all" || product.category_id === category;
      const matchesSearch =
        !term ||
        [product.name, product.sku, product.barcode, product.short_description]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(term));
      return matchesCategory && matchesSearch;
    });
  }, [products, search, category]);

  const addToCart = (product) => {
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);
      if (existing) {
        return current.map((item) =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...current, { ...product, quantity: 1 }];
    });
    setNotice(`${product.name} added to cart`);
    window.setTimeout(() => setNotice(""), 1800);
  };

  const changeQuantity = (productId, amount) => {
    setCart((current) =>
      current
        .map((item) =>
          item.id === productId ? { ...item, quantity: item.quantity + amount } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const cartTotal = cart.reduce(
    (sum, item) => sum + Number(item.promotional_price || item.retail_price || 0) * item.quantity,
    0
  );
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <section className="product-workspace">
      <div className="pw-heading">
        <div>
          <p className="pw-eyebrow">{mode === "pos" ? "SALES REGISTER" : "PRODUCT MANAGEMENT"}</p>
          <h2>{mode === "pos" ? "Point of Sale" : "Products & Inventory"}</h2>
          <p>Live catalogue from the DANTOWN Electrical Kitale database.</p>
        </div>
        <button className="pw-refresh" onClick={loadCatalogue} disabled={loading}>
          <RefreshCw size={16} className={loading ? "pw-spin" : ""} />
          Refresh catalogue
        </button>
      </div>

      {error && (
        <div className="pw-error" role="alert">
          <strong>Catalogue connection issue</strong>
          <span>{error}</span>
          <span>Check that the Vite environment variables and Supabase Data API access are configured.</span>
          <button onClick={loadCatalogue}>Try again</button>
        </div>
      )}

      {notice && <div className="pw-notice">{notice}</div>}

      <div className={`pw-layout ${mode === "catalogue" ? "pw-catalogue-only" : ""}`}>
        <div className="pw-catalogue">
          <div className="pw-tools">
            <label className="pw-search">
              <Search size={18} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search product name, SKU or barcode..."
              />
              {search && <button aria-label="Clear search" onClick={() => setSearch("")}><X size={15} /></button>}
            </label>
            <span className="pw-count">{loading ? "Loading…" : `${visibleProducts.length} products`}</span>
          </div>

          <div className="pw-categories">
            <button className={category === "all" ? "selected" : ""} onClick={() => setCategory("all")}>All products</button>
            {categories.map((item) => (
              <button
                key={item.id}
                className={category === item.id ? "selected" : ""}
                onClick={() => setCategory(item.id)}
              >
                {item.name}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="pw-empty"><RefreshCw className="pw-spin" size={25} /><span>Loading live products…</span></div>
          ) : !error && visibleProducts.length === 0 ? (
            <div className="pw-empty"><Package size={28} /><strong>No products found</strong><span>Try another search or category.</span></div>
          ) : (
            <div className="pw-products">
              {visibleProducts.map((product) => {
                const price = Number(product.promotional_price || product.retail_price || 0);
                return (
                  <article className="pw-product" key={product.id}>
                    <div className="pw-product-image">
                      {images[product.id] ? (
                        <img src={images[product.id]} alt={product.name} loading="lazy" />
                      ) : (
                        <div className="pw-no-image"><ImageOff size={24} /><span>No image</span></div>
                      )}
                    </div>
                    <div className="pw-product-info">
                      <h3>{product.name}</h3>
                      <p>{product.sku ? `SKU: ${product.sku}` : "SKU not set"}</p>
                      {product.short_description && <small>{product.short_description}</small>}
                      <strong>{money(price)}</strong>
                      {product.promotional_price && Number(product.promotional_price) < Number(product.retail_price) && (
                        <del>{money(product.retail_price)}</del>
                      )}
                    </div>
                    {mode === "pos" && (
                      <button className="pw-add" onClick={() => addToCart(product)} aria-label={`Add ${product.name} to cart`}>
                        <Plus size={17} /> Add
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {mode === "pos" && (
          <aside className="pw-cart">
            <div className="pw-cart-heading">
              <div><ShoppingCart size={19} /><h3>Current sale</h3></div>
              <span>{cartCount} items</span>
            </div>
            {cart.length === 0 ? (
              <div className="pw-cart-empty"><ShoppingCart size={30} /><strong>Your cart is empty</strong><span>Add products to begin a sale.</span></div>
            ) : (
              <div className="pw-cart-items">
                {cart.map((item) => {
                  const price = Number(item.promotional_price || item.retail_price || 0);
                  return (
                    <div className="pw-cart-item" key={item.id}>
                      <div className="pw-cart-item-top">
                        <strong>{item.name}</strong>
                        <button aria-label={`Remove ${item.name}`} onClick={() => setCart((current) => current.filter((row) => row.id !== item.id))}><X size={15} /></button>
                      </div>
                      <div className="pw-cart-item-bottom">
                        <span>{money(price * item.quantity)}</span>
                        <div className="pw-quantity">
                          <button aria-label="Decrease quantity" onClick={() => changeQuantity(item.id, -1)}><Minus size={13} /></button>
                          <b>{item.quantity}</b>
                          <button aria-label="Increase quantity" onClick={() => changeQuantity(item.id, 1)}><Plus size={13} /></button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="pw-cart-summary">
              <div><span>Subtotal</span><strong>{money(cartTotal)}</strong></div>
              <div className="pw-total"><span>Total</span><strong>{money(cartTotal)}</strong></div>
              <button className="pw-checkout" disabled={cart.length === 0} onClick={() => setNotice("Cart is ready. Payment and transaction saving will be connected in the next checkout stage.")}>
                Continue to checkout
              </button>
              <p>Checkout is not yet saving transactions or collecting payments.</p>
            </div>
          </aside>
        )}
      </div>
    </section>
  );
}
