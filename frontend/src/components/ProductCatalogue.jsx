import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ImageOff, Plus, Search } from "lucide-react";
import {
  filterAndSortProducts,
  getProductStockStatus,
} from "../lib/productCatalogue";
import "./ProductCatalogue.css";

const VIEWS = [
  ["grid", "Grid"],
  ["list", "List"],
  ["compact", "Compact"],
  ["large", "Large cards"],
  ["small", "Small cards"],
  ["image", "Images"],
];

const COLUMNS = [2, 3, 4, 5, 6];
const ROWS = [2, 3, 4, 5];

function productCode(product) {
  const parts = [];
  if (product.sku) parts.push(`SKU ${product.sku}`);
  if (product.barcode) parts.push(`Barcode ${product.barcode}`);
  return parts.join(" · ") || "SKU or barcode not recorded";
}

export default function ProductCatalogue({
  products,
  stockByProduct,
  categories,
  loading,
  preferences,
  onPreferencesChange,
  onAdd,
  formatMoney,
  onLoadRecent,
  onLoadImages,
  onError,
}) {
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [stockFilter, setStockFilter] = useState("all");
  const [sortBy, setSortBy] = useState("name");
  const [page, setPage] = useState(1);
  const [recentProductIds, setRecentProductIds] = useState(null);
  const [recentError, setRecentError] = useState("");
  const [imageCache, setImageCache] = useState({});
  const [loadedImageIds, setLoadedImageIds] = useState(() => new Set());
  const [failedImages, setFailedImages] = useState({});

  useEffect(() => {
    if (sortBy !== "recent" || recentProductIds !== null) return undefined;
    let active = true;
    onLoadRecent()
      .then((productIds) => {
        if (active) {
          setRecentProductIds(productIds);
          setRecentError("");
        }
      })
      .catch((error) => {
        if (active) {
          const message =
            error instanceof Error ? error.message : "Recent product dates are unavailable.";
          setRecentError(message);
          onError(`Recently added sort could not be loaded: ${message}`);
        }
      });
    return () => {
      active = false;
    };
  }, [sortBy, recentProductIds, onLoadRecent, onError]);

  const visibleProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        search,
        categoryId,
        stockStatus: stockFilter,
        sortBy,
        stockByProduct,
        recentProductIds: recentProductIds || [],
      }),
    [
      products,
      search,
      categoryId,
      stockFilter,
      sortBy,
      stockByProduct,
      recentProductIds,
    ]
  );
  const categoryNames = useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories]
  );
  const pageSize = Math.max(
    1,
    Number(preferences.productRows) * Number(preferences.productColumns)
  );
  const pageCount = Math.max(1, Math.ceil(visibleProducts.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageProducts = visibleProducts.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );
  const pageProductKey = pageProducts.map((product) => product.id).join("|");
  const cardSize =
    preferences.productView === "large"
      ? "large"
      : preferences.productView === "small"
        ? "small"
        : preferences.productCardSize;

  useEffect(() => {
    const productIds = pageProductKey ? pageProductKey.split("|") : [];
    const missingImageIds = productIds.filter(
      (productId) => !loadedImageIds.has(productId)
    );
    if (!missingImageIds.length) return undefined;

    let active = true;
    onLoadImages(missingImageIds)
      .then((loadedImages) => {
        if (!active) return;
        setImageCache((current) => ({ ...current, ...loadedImages }));
        setLoadedImageIds(
          (current) => new Set([...current, ...missingImageIds])
        );
      })
      .catch((error) => {
        if (active) {
          onError(
            `Product images could not be loaded: ${
              error instanceof Error ? error.message : "image query failed"
            }`
          );
        }
      });
    return () => {
      active = false;
    };
  }, [pageProductKey, loadedImageIds, onLoadImages, onError]);

  function updatePreference(key, value) {
    setPage(1);
    onPreferencesChange({ [key]: value });
  }

  function addByScan(event) {
    if (event.key !== "Enter") return;
    const term = search.trim().toLowerCase();
    const product = products.find(
      (item) =>
        String(item.barcode || "").toLowerCase() === term ||
        String(item.sku || "").toLowerCase() === term
    );
    if (product) {
      onAdd(product);
      setSearch("");
    }
  }

  return (
    <div className="product-catalogue">
      <div className="product-catalogue-heading">
        <div>
          <h2>Product catalogue</h2>
          <p>
            {loading
              ? "Loading live products..."
              : `${products.length.toLocaleString()} active products`}
            {" · Search by name, SKU, or barcode"}
          </p>
        </div>
        <label className="product-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setPage(1);
              setSearch(event.target.value);
            }}
            onKeyDown={addByScan}
            placeholder="Scan barcode or search products"
            aria-label="Search products by name, SKU, or barcode"
          />
        </label>
      </div>

      <div className="product-catalogue-settings">
        <div className="product-view-modes" role="group" aria-label="Product display mode">
          {VIEWS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={preferences.productView === value}
              className={preferences.productView === value ? "selected" : ""}
              onClick={() => updatePreference("productView", value)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="product-grid-settings">
          <label>
            Columns
            <select
              value={preferences.productColumns}
              onChange={(event) =>
                updatePreference("productColumns", Number(event.target.value))
              }
              aria-label="Preferred product columns"
            >
              {COLUMNS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label>
            Rows
            <select
              value={preferences.productRows}
              onChange={(event) =>
                updatePreference("productRows", Number(event.target.value))
              }
              aria-label="Product rows per page"
            >
              {ROWS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label>
            Card size
            <select
              value={preferences.productCardSize}
              onChange={(event) =>
                updatePreference("productCardSize", event.target.value)
              }
              aria-label="Product card size"
            >
              <option value="small">Small</option>
              <option value="standard">Standard</option>
              <option value="large">Large</option>
            </select>
          </label>
        </div>
      </div>

      <div className="product-catalogue-filters">
        <label>
          Category
          <select
            value={categoryId}
            onChange={(event) => {
              setPage(1);
              setCategoryId(event.target.value);
            }}
            aria-label="Filter products by category"
          >
            <option value="all">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Stock status
          <select
            value={stockFilter}
            onChange={(event) => {
              setPage(1);
              setStockFilter(event.target.value);
            }}
            aria-label="Filter products by stock status"
          >
            <option value="all">All stock</option>
            <option value="in">In stock</option>
            <option value="low">Low stock</option>
            <option value="out">Out of stock</option>
            <option value="unknown">Stock not recorded</option>
          </select>
        </label>
        <label>
          Sort by
          <select
            value={sortBy}
            onChange={(event) => {
              setPage(1);
              setSortBy(event.target.value);
            }}
            aria-label="Sort products"
          >
            <option value="name">Name: A to Z</option>
            <option value="price-low">Price: low to high</option>
            <option value="price-high">Price: high to low</option>
            <option value="recent">Recently added</option>
          </select>
        </label>
      </div>

      {recentError && (
        <p className="product-catalogue-message" role="status">
          Recently added sorting is unavailable: {recentError}
        </p>
      )}
      <p className="product-catalogue-note">
        Stock shown is total available across recorded locations. Brand filtering is
        unavailable because the active product query has no brand field.
      </p>

      <div
        className="pos-product-grid"
        data-view={preferences.productView}
        data-card-size={cardSize}
        data-columns={preferences.productColumns}
        style={{ "--catalogue-columns": preferences.productColumns }}
        aria-live="polite"
      >
        {pageProducts.map((product) => {
          const stock = stockByProduct[product.id] || {};
          const hasRecordedStock =
            stock.available !== undefined &&
            stock.available !== null &&
            Number.isFinite(Number(stock.available));
          const available = hasRecordedStock ? Number(stock.available) : 0;
          const reorderLevel = Number(stock.reorderLevel || 0);
          const status = getProductStockStatus(
            hasRecordedStock ? available : undefined,
            reorderLevel
          );
          const statusLabel =
            status === "unknown"
              ? "Stock not recorded"
              : status === "out"
              ? "Out of stock"
              : status === "low"
                ? "Low stock"
                : "In stock";
          const imageUrl = imageCache[product.id];
          const price = Number(
            product.promotional_price ?? product.retail_price ?? 0
          );

          return (
            <article
              className="pos-product"
              key={product.id}
              data-view={preferences.productView}
            >
              <div className="product-card-image">
                {imageUrl && !failedImages[product.id] ? (
                  <img
                    src={imageUrl}
                    alt={product.name}
                    loading="lazy"
                    decoding="async"
                    onError={() =>
                      setFailedImages((current) => ({
                        ...current,
                        [product.id]: true,
                      }))
                    }
                  />
                ) : (
                  <div className="product-image-placeholder">
                    <ImageOff size={22} aria-hidden="true" />
                    <span>No image</span>
                  </div>
                )}
              </div>
              <div className="product-card-content">
                <span className={`product-stock-status ${status}`}>
                  {statusLabel}
                </span>
                <h3 title={product.name}>{product.name}</h3>
                <p className="product-card-code" title={productCode(product)}>
                  {productCode(product)}
                </p>
                <p className="product-card-category">
                  {categoryNames.get(product.category_id) || "Uncategorised"}
                </p>
                <div className="product-card-footer">
                  <div>
                    <strong>{formatMoney(price)}</strong>
                    <span>
                      {hasRecordedStock
                        ? `${available.toLocaleString()} available`
                        : "Stock not recorded"}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="product-add-button"
                    disabled={!hasRecordedStock || available <= 0}
                    onClick={() => onAdd(product)}
                    aria-label={`Add ${product.name} to cart`}
                  >
                    <Plus size={16} aria-hidden="true" />
                    Add
                  </button>
                </div>
              </div>
            </article>
          );
        })}
        {!pageProducts.length && (
          <p className="product-catalogue-empty">
            {loading ? "Loading catalogue..." : "No products match these filters."}
          </p>
        )}
      </div>

      <div className="product-pagination">
        <span>
          {visibleProducts.length
            ? `Showing ${(currentPage - 1) * pageSize + 1}-${Math.min(
                currentPage * pageSize,
                visibleProducts.length
              )} of ${visibleProducts.length}`
            : "0 products"}
        </span>
        <div>
          <button
            type="button"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={currentPage <= 1}
            aria-label="Previous product page"
          >
            <ChevronLeft size={17} />
            Previous
          </button>
          <span>
            Page {currentPage} of {pageCount}
          </span>
          <button
            type="button"
            onClick={() =>
              setPage((current) => Math.min(pageCount, current + 1))
            }
            disabled={currentPage >= pageCount}
            aria-label="Next product page"
          >
            Next
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
    </div>
  );
}
