import assert from "node:assert/strict";
import test from "node:test";
import {
  aggregateInventoryRows,
  filterAndSortProducts,
  getProductStockStatus,
} from "./productCatalogue.js";

const products = [
  {
    id: "cable",
    name: "Cable",
    sku: "CB-01",
    barcode: "001234",
    category_id: "electrical",
    retail_price: 100,
  },
  {
    id: "switch",
    name: "Switch",
    sku: "SW-02",
    category_id: "electrical",
    retail_price: 60,
    promotional_price: 50,
  },
  {
    id: "lamp",
    name: "Lamp",
    sku: "LP-03",
    category_id: "lighting",
    retail_price: 75,
  },
];

test("searches name, SKU, and barcode while applying category and stock filters", () => {
  const rows = filterAndSortProducts(products, {
    search: "001234",
    categoryId: "electrical",
    stockStatus: "low",
    stockByProduct: {
      cable: { available: 2, reorderLevel: 5 },
      switch: { available: 8, reorderLevel: 2 },
    },
  });

  assert.deepEqual(rows.map((product) => product.id), ["cable"]);
});

test("distinguishes unrecorded stock from out-of-stock and healthy inventory", () => {
  assert.equal(getProductStockStatus(undefined), "unknown");
  assert.equal(getProductStockStatus(null), "unknown");
  assert.equal(getProductStockStatus(0, 5), "out");
  assert.equal(getProductStockStatus(-2, 5), "out");
  assert.equal(getProductStockStatus(5, 5), "low");
  assert.equal(getProductStockStatus(6, 5), "in");
  assert.equal(getProductStockStatus(3, 0), "in");
});

test("filters products with missing inventory as unrecorded", () => {
  assert.deepEqual(
    filterAndSortProducts(products, {
      stockStatus: "unknown",
      stockByProduct: {},
    }).map((product) => product.id),
    ["cable", "lamp", "switch"]
  );
});

test("aggregates available stock and reorder levels across warehouse rows", () => {
  assert.deepEqual(
    aggregateInventoryRows([
      {
        product_id: "cable",
        quantity: 7,
        reserved_quantity: 2,
        reorder_level: 4,
        warehouse_id: "main",
      },
      {
        product_id: "cable",
        quantity: 5,
        reserved_quantity: 1,
        reorder_level: 3,
        warehouse_id: "store",
      },
      {
        product_id: "switch",
        quantity: 2,
        reserved_quantity: 3,
        reorder_level: 1,
        warehouse_id: "main",
      },
    ]),
    {
      cable: { available: 9, reorderLevel: 7 },
      switch: { available: 0, reorderLevel: 1 },
    }
  );
});

test("sorts by effective selling price and by supplied creation order", () => {
  assert.deepEqual(
    filterAndSortProducts(products, { sortBy: "price-low" }).map(
      (product) => product.id
    ),
    ["switch", "lamp", "cable"]
  );
  assert.deepEqual(
    filterAndSortProducts(products, {
      sortBy: "recent",
      recentProductIds: ["lamp", "cable", "switch"],
    }).map((product) => product.id),
    ["lamp", "cable", "switch"]
  );
});
