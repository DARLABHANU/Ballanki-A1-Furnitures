const assert = require('node:assert/strict');
const pricing = require('../src/lib/deliveryPricing');
const preorder = require('../src/lib/preorder');
const distance = require('../src/lib/distance');

const defaults = { ...pricing.defaults, zones: [] };
const items = [{ quantity: 2 }];
let checks = 0;

// 1. Default rate is ₹70/km, no base fee, no free-above threshold.
assert.equal(defaults.per_km_fee, 70);
assert.equal(defaults.base_fee, 0);
assert.equal(defaults.free_above, 0);
checks++;

// 2. Standard ₹70/km calculation with 0% discount when cart <= ₹1,00,000.
const q99 = pricing.calculate(defaults, items, '530001', 99999, { distance_km: 10, distance_source: 'osrm_road' });
assert.equal(q99.original_amount, 700);
assert.equal(q99.discount_percent, 0);
assert.equal(q99.discount_amount, 0);
assert.equal(q99.amount, 700);
checks++;

const q100kExact = pricing.calculate(defaults, items, '530001', 100000, { distance_km: 10 });
assert.equal(q100kExact.discount_percent, 0);
assert.equal(q100kExact.amount, 700);
checks++;

// 3. Cart value strictly above ₹1,00,000 (up to ₹1,50,000) -> 10% off DELIVERY ONLY.
const qAbove1L = pricing.calculate(defaults, items, '530001', 100000.01, { distance_km: 10 });
assert.equal(qAbove1L.original_amount, 700);
assert.equal(qAbove1L.discount_percent, 10);
assert.equal(qAbove1L.discount_amount, 70);
assert.equal(qAbove1L.amount, 630);
checks++;

const q150kExact = pricing.calculate(defaults, items, '530001', 150000, { distance_km: 20 });
assert.equal(q150kExact.original_amount, 1400);
assert.equal(q150kExact.discount_percent, 10);
assert.equal(q150kExact.discount_amount, 140);
assert.equal(q150kExact.amount, 1260);
checks++;

// 4. Cart value strictly above ₹1,50,000 -> 25% off DELIVERY ONLY (not stacked with 10%).
const qAbove150k = pricing.calculate(defaults, items, '530001', 150000.01, { distance_km: 20 });
assert.equal(qAbove150k.original_amount, 1400);
assert.equal(qAbove150k.discount_percent, 25);
assert.equal(qAbove150k.discount_amount, 350);
assert.equal(qAbove150k.amount, 1050);
checks++;

// 5. Verify product subtotal is NEVER discounted by delivery discount tiers.
const orderTotals120k = preorder.totals(
  [{ unit_price: 60000, quantity: 2, ready_stock_quantity: 2, preorder_quantity: 0, advance_amount: 0 }],
  0,
  pricing.calculate(defaults, items, '530001', 120000, { distance_km: 10 }).amount
);
assert.equal(orderTotals120k.subtotal, 120000);
assert.equal(orderTotals120k.shipping_amount, 630);
assert.equal(orderTotals120k.total_amount, 120630);
checks++;

const orderTotals200k = preorder.totals(
  [{ unit_price: 100000, quantity: 2, ready_stock_quantity: 2, preorder_quantity: 0, advance_amount: 0 }],
  0,
  pricing.calculate(defaults, items, '530001', 200000, { distance_km: 10 }).amount
);
assert.equal(orderTotals200k.subtotal, 200000);
assert.equal(orderTotals200k.shipping_amount, 525);
assert.equal(orderTotals200k.total_amount, 200525);
checks++;

// 6. Fractional km rounded to 2 decimal places, minimum 0 km.
const qFrac = pricing.calculate(defaults, items, '530001', 50000, { distance_km: 12.346 });
assert.equal(qFrac.distance_km, 12.35);
assert.equal(qFrac.amount, 864.5);
checks++;

// 7. Missing address returns requires_address=true when zones is empty.
const qNoAddr = pricing.calculate(defaults, items, undefined, 50000);
assert.equal(qNoAddr.requires_address, true);
assert.equal(qNoAddr.amount, 0);
checks++;

// 8. Legacy DB policy normalization replaces old flat 1500 / free_above 100000.
const legacy = pricing.normalizePolicy({ base_fee: 1500, per_item_fee: 0, free_above: 100000, allow_other_pincodes: true, zones: [] });
assert.equal(legacy.per_km_fee, 70);
assert.equal(legacy.base_fee, 0);
assert.equal(legacy.free_above, 0);
assert.equal(pricing.calculate(legacy, items, '530001', 120000, { distance_km: 10 }).amount, 630);
checks++;

// 9. Validation errors: bad PIN type, malformed zone, decimal precision, bad discount, duplicate threshold, bad coords.
assert.throws(() => pricing.calculate(defaults, items, 531019, 50000), (e) => e.status === 400);
assert.throws(() => pricing.validate({ ...defaults, zones: [null] }), (e) => e.status === 400);
assert.throws(() => pricing.validate({ ...defaults, base_fee: 1.001 }), (e) => e.status === 400);
assert.throws(() => pricing.validate({ ...defaults, per_km_fee: -5 }), (e) => e.status === 400);
assert.throws(() => pricing.validate({ ...defaults, delivery_discounts: [{ min_subtotal: 100000, percent_off: 101 }] }), (e) => e.status === 400);
assert.throws(() => pricing.validate({ ...defaults, delivery_discounts: [{ min_subtotal: 100000, percent_off: 10 }, { min_subtotal: 100000, percent_off: 20 }] }), (e) => e.status === 400);
assert.throws(() => pricing.validate({ ...defaults, origin_latitude: 120 }), (e) => e.status === 400);
assert.throws(() => pricing.validate({ ...defaults, origin_pincode: '123' }), (e) => e.status === 400);
assert.equal(pricing.validate({ ...defaults, base_fee: 0.29 }).base_fee, 0.29);
checks += 9;

// 10. Zone overrides and unavailable PIN codes.
const zone = { name: 'Local', prefixes: ['531019'], available: true, base_fee: 100, per_item_fee: 50, per_km_fee: 0, free_above: 0 };
const policy = pricing.validate({ ...defaults, zones: [zone], allow_other_pincodes: false });
assert.equal(pricing.calculate(policy, items, '531019', 50000).amount, 200);
assert.equal(pricing.calculate(policy, items, '531019', 120000).amount, 180); // 10% off 200
assert.equal(pricing.calculate(policy, items, '531019', 200000).amount, 150); // 25% off 200
assert.throws(() => pricing.calculate(policy, items, '110001', 50000), (e) => e.status === 422);
checks += 4;

// 11. Async quote() with resolver and OSRM / Haversine fallback check.
(async () => {
  const quoted = await pricing.quote(defaults, items, { pincode: '530001' }, 160000, {
    distanceResolver: async () => ({ distance_km: 15.5, distance_source: 'osrm_road' }),
  });
  assert.equal(quoted.distance_km, 15.5);
  assert.equal(quoted.distance_source, 'osrm_road');
  assert.equal(quoted.original_amount, 1085); // 15.5 * 70
  assert.equal(quoted.discount_percent, 25);
  assert.equal(quoted.discount_amount, 271.25);
  assert.equal(quoted.amount, 813.75);
  checks++;

  // Same PIN code as origin returns 0 km immediately without network calls.
  const samePin = await distance.calculateDistance(
    { latitude: 17.6538, longitude: 83.0306, pincode: '531033' },
    { pincode: '531033' }
  );
  assert.equal(samePin.distance_km, 0);
  assert.equal(samePin.distance_source, 'same_pincode');
  checks++;

  // Haversine fallback when OSRM fails.
  const origFetch = global.fetch;
  global.fetch = async (url) => {
    const u = String(url);
    if (u.includes('nominatim')) {
      return { ok: true, json: async () => [{ lat: '17.6868', lon: '83.2185', display_name: 'Visakhapatnam' }] };
    }
    throw new Error('OSRM offline');
  };
  try {
    const fallback = await distance.calculateDistance(
      { latitude: 17.6538, longitude: 83.0306, pincode: '531033' },
      { pincode: '530002' }
    );
    assert.equal(fallback.distance_source, 'haversine_fallback');
    assert.ok(fallback.distance_km > 15 && fallback.distance_km < 25, `Unexpected km: ${fallback.distance_km}`);
    checks++;
  } finally {
    global.fetch = origFetch;
  }

  console.log(`${checks} delivery pricing checks passed: ₹70/km, 10%/25% delivery-only discounts, subtotal untouched, rounding, legacy normalization, validation, zones, and OSM/Haversine fallback.`);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
