import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_UI_PREFERENCES,
  normalizeUiPreferences,
} from "./uiPreferences.js";

test("uses valid saved layout settings and preserves sidebar choice", () => {
  assert.deepEqual(
    normalizeUiPreferences({
      productView: "image",
      productColumns: "6",
      productRows: 5,
      productCardSize: "large",
      tableDensity: "compact",
      sidebarOpen: false,
    }),
    {
      productView: "image",
      productColumns: 6,
      productRows: 5,
      productCardSize: "large",
      tableDensity: "compact",
      sidebarOpen: false,
    }
  );
});

test("falls back safely for invalid or missing preferences", () => {
  assert.deepEqual(normalizeUiPreferences({ productColumns: 99 }, false), {
    ...DEFAULT_UI_PREFERENCES,
    sidebarOpen: false,
  });
});
