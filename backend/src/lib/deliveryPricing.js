const crypto = require('crypto');
const { Setting } = require('../models/Commerce');
const { fail } = require('./http');
const { money } = require('./preorder');
const distanceLib = require('./distance');

const DEFAULT_DELIVERY_DISCOUNTS = [
  { min_subtotal: 100000, percent_off: 10 },
  { min_subtotal: 150000, percent_off: 25 },
];

const defaults = {
  base_fee: 0,
  per_item_fee: 0,
  per_km_fee: 70,
  free_above: 0,
  origin_label: 'Sirasapalli village, Anakapalle, Andhra Pradesh',
  origin_pincode: '531033',
  origin_latitude: 17.6538,
  origin_longitude: 83.0306,
  delivery_discounts: DEFAULT_DELIVERY_DISCOUNTS,
  allow_other_pincodes: true,
  zones: [],
};

function amount(value) {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 10000000 ||
    Math.abs(Math.round(value * 100) - value * 100) > 0.000001
  ) {
    fail(400, 'Delivery charges must be valid non-negative rupee amounts with at most two decimal places');
  }
  return value;
}

function percent(value) {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 100 ||
    Math.abs(Math.round(value * 100) - value * 100) > 0.000001
  ) {
    fail(400, 'Delivery discount percentages must be between 0 and 100 with at most two decimal places');
  }
  return value;
}

function coord(value, min, max, label) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    fail(400, `Enter a valid ${label} between ${min} and ${max}`);
  }
  return Math.round(value * 1000000) / 1000000;
}

function validateDiscounts(raw) {
  if (raw === undefined) return DEFAULT_DELIVERY_DISCOUNTS.map((d) => ({ ...d }));
  if (!Array.isArray(raw) || raw.length > 10) {
    fail(400, 'Provide up to 10 delivery discount tiers');
  }
  const seen = new Set();
  const tiers = raw.map((row) => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      fail(400, 'Invalid delivery discount tier');
    }
    const min_subtotal = amount(row.min_subtotal);
    const percent_off = percent(row.percent_off);
    if (seen.has(min_subtotal)) {
      fail(400, 'Duplicate cart value threshold in delivery discounts');
    }
    seen.add(min_subtotal);
    return { min_subtotal, percent_off };
  });
  tiers.sort((a, b) => a.min_subtotal - b.min_subtotal);
  return tiers;
}

function validate(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    !Array.isArray(body.zones) ||
    body.zones.length > 100 ||
    typeof body.allow_other_pincodes !== 'boolean'
  ) {
    fail(400, 'Provide a valid delivery policy');
  }

  const origin_pincode =
    body.origin_pincode === undefined || body.origin_pincode === null || body.origin_pincode === ''
      ? ''
      : String(body.origin_pincode).trim();
  if (origin_pincode && !/^[1-9]\d{5}$/.test(origin_pincode)) {
    fail(400, 'Store origin PIN code must be a valid 6-digit Indian PIN code');
  }

  const origin_label =
    body.origin_label === undefined
      ? defaults.origin_label
      : typeof body.origin_label === 'string' && body.origin_label.trim().length <= 200
        ? body.origin_label.trim()
        : fail(400, 'Store origin label must be text under 200 characters');

  const value = {
    base_fee: amount(body.base_fee),
    per_item_fee: amount(body.per_item_fee),
    per_km_fee: body.per_km_fee === undefined ? defaults.per_km_fee : amount(body.per_km_fee),
    free_above: amount(body.free_above),
    origin_label,
    origin_pincode: body.origin_pincode === undefined ? defaults.origin_pincode : origin_pincode,
    origin_latitude:
      body.origin_latitude === undefined
        ? defaults.origin_latitude
        : coord(body.origin_latitude, -90, 90, 'latitude'),
    origin_longitude:
      body.origin_longitude === undefined
        ? defaults.origin_longitude
        : coord(body.origin_longitude, -180, 180, 'longitude'),
    delivery_discounts: validateDiscounts(body.delivery_discounts),
    allow_other_pincodes: body.allow_other_pincodes,
    zones: [],
  };

  const used = new Set();
  for (const row of body.zones) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      fail(400, 'Invalid delivery zone');
    }
    if (
      typeof row.name !== 'string' ||
      !row.name.trim() ||
      row.name.length > 100 ||
      !Array.isArray(row.prefixes) ||
      !row.prefixes.length ||
      row.prefixes.length > 100 ||
      typeof row.available !== 'boolean'
    ) {
      fail(400, 'Each delivery zone needs a name, PIN prefixes and availability');
    }
    const prefixes = row.prefixes.map((p) => String(p).trim());
    for (const prefix of prefixes) {
      if (!/^[1-9]\d{1,5}$/.test(prefix) || used.has(prefix)) {
        fail(400, 'PIN prefixes must contain 2-6 digits and cannot be duplicated');
      }
      used.add(prefix);
    }
    const zoneEntry = {
      name: row.name.trim(),
      prefixes,
      available: row.available,
      base_fee: amount(row.base_fee),
      per_item_fee: amount(row.per_item_fee),
      free_above: amount(row.free_above),
    };
    if (row.per_km_fee !== undefined && row.per_km_fee !== null) {
      zoneEntry.per_km_fee = amount(row.per_km_fee);
    }
    value.zones.push(zoneEntry);
  }
  return value;
}

function normalizePolicy(raw) {
  if (!raw || typeof raw !== 'object') return { ...defaults, delivery_discounts: DEFAULT_DELIVERY_DISCOUNTS.map((d) => ({ ...d })), zones: [] };
  // Legacy policies saved before distance-based pricing lacked per_km_fee.
  if (raw.per_km_fee === undefined) {
    return {
      ...defaults,
      delivery_discounts: DEFAULT_DELIVERY_DISCOUNTS.map((d) => ({ ...d })),
      allow_other_pincodes: raw.allow_other_pincodes ?? defaults.allow_other_pincodes,
      per_item_fee: typeof raw.per_item_fee === 'number' ? raw.per_item_fee : 0,
      zones: Array.isArray(raw.zones) ? raw.zones : [],
    };
  }
  return {
    ...defaults,
    ...raw,
    delivery_discounts: Array.isArray(raw.delivery_discounts)
      ? raw.delivery_discounts
      : DEFAULT_DELIVERY_DISCOUNTS.map((d) => ({ ...d })),
    zones: Array.isArray(raw.zones) ? raw.zones : [],
  };
}

async function policy() {
  const saved = (await Setting.findOne({ key: 'delivery-policy' }))?.value || null;
  return normalizePolicy(saved);
}

function resolveZone(rules, pincode) {
  if (pincode && (typeof pincode !== 'string' || !/^[1-9]\d{5}$/.test(pincode))) {
    fail(400, 'Select an address with a valid delivery PIN code');
  }
  if (rules.zones.length && !pincode) {
    fail(400, 'Select a delivery address to calculate delivery charges');
  }
  let match;
  for (const zone of rules.zones) {
    for (const prefix of zone.prefixes) {
      if (pincode?.startsWith(prefix) && (!match || prefix.length > match.length)) {
        match = { zone, length: prefix.length };
      }
    }
  }
  const zone = match?.zone;
  if (zone?.available === false || (!zone && !rules.allow_other_pincodes)) {
    fail(422, 'Delivery is not available for this PIN code. Contact the store.');
  }
  return zone;
}

function discountForSubtotal(tiers, subtotal) {
  if (!Array.isArray(tiers) || !tiers.length) return { percent_off: 0, min_subtotal: null };
  let best = { percent_off: 0, min_subtotal: null };
  for (const tier of tiers) {
    // Strictly above the configured threshold (e.g., > 100000 for 10%, > 150000 for 25%).
    if (subtotal > tier.min_subtotal && tier.percent_off > best.percent_off) {
      best = { percent_off: tier.percent_off, min_subtotal: tier.min_subtotal };
    }
  }
  return best;
}

function calculate(rules, items, pincode, subtotal, options = {}) {
  const effectiveRules = normalizePolicy(rules);
  const zone = resolveZone(effectiveRules, pincode);
  const rate = zone || effectiveRules;
  const qty = items.reduce((n, i) => n + i.quantity, 0);
  const base_fee = rate.base_fee ?? 0;
  const per_item_fee = rate.per_item_fee ?? 0;
  const per_km_fee = rate.per_km_fee !== undefined ? rate.per_km_fee : (effectiveRules.per_km_fee ?? 0);
  const free_above = rate.free_above ?? 0;
  const tiers = Array.isArray(effectiveRules.delivery_discounts) ? effectiveRules.delivery_discounts : [];

  const hasDistance = typeof options.distance_km === 'number' && Number.isFinite(options.distance_km) && options.distance_km >= 0;
  const resolvedDistance = hasDistance ? distanceLib.roundKm(options.distance_km) : null;
  const requiresAddress = qty > 0 && per_km_fee > 0 && !pincode && !(free_above > 0 && subtotal >= free_above);

  let distance_charge = 0;
  let original_amount = 0;
  let discount_percent = 0;
  let discount_threshold = null;
  let discount_amount = 0;
  let amount_due = 0;

  if (qty > 0 && !(free_above > 0 && subtotal >= free_above)) {
    distance_charge = resolvedDistance !== null ? money(resolvedDistance * per_km_fee) : 0;
    original_amount = money(base_fee + per_item_fee * qty + distance_charge);
    const tier = discountForSubtotal(tiers, subtotal);
    discount_percent = tier.percent_off;
    discount_threshold = tier.min_subtotal;
    // Discount applies ONLY to delivery charges, never to product subtotal.
    discount_amount = discount_percent > 0 ? money((original_amount * discount_percent) / 100) : 0;
    amount_due = money(Math.max(0, original_amount - discount_amount));
  }

  return {
    amount: amount_due,
    original_amount,
    discount_percent,
    discount_threshold,
    discount_amount,
    distance_km: resolvedDistance,
    distance_source: resolvedDistance !== null ? (options.distance_source || 'manual') : 'none',
    distance_charge,
    per_km_fee,
    base_fee,
    per_item_fee,
    free_above,
    delivery_discounts: tiers,
    requires_address: requiresAddress,
    origin_label: effectiveRules.origin_label || null,
    origin_pincode: effectiveRules.origin_pincode || null,
    zone: zone?.name || 'Standard delivery',
    pincode: pincode || null,
    policy_version: crypto.createHash('sha256').update(JSON.stringify(effectiveRules)).digest('hex').slice(0, 20),
  };
}

async function quote(rules, items, destination, subtotal, options = {}) {
  const effectiveRules = normalizePolicy(rules);
  const pincode =
    typeof destination === 'string'
      ? destination
      : destination?.pincode !== undefined
        ? destination.pincode
        : undefined;
  const zone = resolveZone(effectiveRules, pincode);
  const rate = zone || effectiveRules;
  const qty = items.reduce((n, i) => n + i.quantity, 0);
  const per_km_fee = rate.per_km_fee !== undefined ? rate.per_km_fee : (effectiveRules.per_km_fee ?? 0);
  const free_above = rate.free_above ?? 0;

  let distance_km = options.distance_km;
  let distance_source = options.distance_source;

  if (
    distance_km === undefined &&
    qty > 0 &&
    per_km_fee > 0 &&
    pincode &&
    !(free_above > 0 && subtotal >= free_above)
  ) {
    const resolver = options.distanceResolver || distanceLib.calculateDistance;
    const origin = {
      latitude: effectiveRules.origin_latitude,
      longitude: effectiveRules.origin_longitude,
      pincode: effectiveRules.origin_pincode,
    };
    const dest = typeof destination === 'string' ? { pincode: destination } : destination;
    const resolved = await resolver(origin, dest);
    distance_km = resolved.distance_km;
    distance_source = resolved.distance_source;
  }

  return calculate(effectiveRules, items, pincode, subtotal, { distance_km, distance_source });
}

module.exports = { defaults, DEFAULT_DELIVERY_DISCOUNTS, validate, normalizePolicy, policy, calculate, quote, discountForSubtotal };

