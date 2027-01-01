export const DEFAULT_UI_PREFERENCES = {
  productView: "grid",
  productColumns: 4,
  productRows: 4,
  productCardSize: "standard",
  tableDensity: "comfortable",
  sidebarOpen: true,
};

const PRODUCT_VIEWS = new Set([
  "grid",
  "list",
  "compact",
  "large",
  "small",
  "image",
]);
const CARD_SIZES = new Set(["small", "standard", "large"]);
const TABLE_DENSITIES = new Set(["comfortable", "compact"]);

export function normalizeUiPreferences(value, defaultSidebarOpen = true) {
  const saved = value && typeof value === "object" ? value : {};
  const columns = Number(saved.productColumns);
  const rows = Number(saved.productRows);

  return {
    productView: PRODUCT_VIEWS.has(saved.productView)
      ? saved.productView
      : DEFAULT_UI_PREFERENCES.productView,
    productColumns: [2, 3, 4, 5, 6].includes(columns) ? columns : 4,
    productRows: [2, 3, 4, 5].includes(rows) ? rows : 4,
    productCardSize: CARD_SIZES.has(saved.productCardSize)
      ? saved.productCardSize
      : DEFAULT_UI_PREFERENCES.productCardSize,
    tableDensity: TABLE_DENSITIES.has(saved.tableDensity)
      ? saved.tableDensity
      : DEFAULT_UI_PREFERENCES.tableDensity,
    sidebarOpen:
      typeof saved.sidebarOpen === "boolean"
        ? saved.sidebarOpen
        : defaultSidebarOpen,
  };
}
