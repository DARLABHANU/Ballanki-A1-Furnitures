"use client";
import { useEffect, useState, FormEvent } from 'react';
import { api } from '@/lib/api';
import { getApiError } from '@/lib/utils';
import toast from 'react-hot-toast';
import { Plus, Trash2, RefreshCw, Save, MapPin } from 'lucide-react';

type Rate = { base_fee: number; per_item_fee: number; free_above: number; per_km_fee?: number };
type Zone = Rate & { name: string; prefixes: string[]; available: boolean };
type DiscountTier = { min_subtotal: number; percent_off: number };
type Policy = {
  base_fee: number;
  per_item_fee: number;
  per_km_fee: number;
  free_above: number;
  origin_label: string;
  origin_pincode: string;
  origin_latitude: number;
  origin_longitude: number;
  delivery_discounts: DiscountTier[];
  allow_other_pincodes: boolean;
  zones: Zone[];
};

const input = 'mt-1 block w-full rounded-lg border bg-white p-3 text-sm';

export default function StoreOperations() {
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [readiness, setReadiness] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');

  const load = () =>
    Promise.all([
      api.get('/admin/delivery-policy').then(({ data }) => setPolicy(data)),
      api.get('/admin/payment-readiness').then(({ data }) => setReadiness(data)),
    ]).catch((e) => setError(getApiError(e)));

  useEffect(() => {
    void load();
  }, []);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!policy) return;
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...policy,
        zones: policy.zones.map((z) => {
          const clean: Zone = {
            ...z,
            prefixes: z.prefixes.filter(Boolean),
          };
          if (clean.per_km_fee === undefined || Number.isNaN(clean.per_km_fee)) {
            delete clean.per_km_fee;
          }
          return clean;
        }),
      };
      const { data } = await api.put('/admin/delivery-policy', payload);
      setPolicy(data);
      toast.success('Delivery prices saved. New checkout quotes use these rates.');
    } catch (e) {
      setError(getApiError(e));
    } finally {
      setSaving(false);
    }
  };

  const lookupOriginCoords = async () => {
    if (!policy?.origin_pincode) {
      toast.error('Enter the store origin PIN code first');
      return;
    }
    setLocating(true);
    setError('');
    try {
      const { data } = await api.post('/admin/delivery-policy/geocode', {
        pincode: policy.origin_pincode.trim(),
      });
      setPolicy((p) =>
        p
          ? {
              ...p,
              origin_latitude: Math.round(data.latitude * 1000000) / 1000000,
              origin_longitude: Math.round(data.longitude * 1000000) / 1000000,
            }
          : p
      );
      toast.success('Coordinates updated from PIN code. Save to apply.');
    } catch (e) {
      setError(getApiError(e));
    } finally {
      setLocating(false);
    }
  };

  const patchZone = (index: number, patch: Partial<Zone>) =>
    setPolicy((p) => (p ? { ...p, zones: p.zones.map((z, i) => (i === index ? { ...z, ...patch } : z)) } : p));

  const patchDiscount = (index: number, patch: Partial<DiscountTier>) =>
    setPolicy((p) =>
      p
        ? {
            ...p,
            delivery_discounts: p.delivery_discounts.map((d, i) => (i === index ? { ...d, ...patch } : d)),
          }
        : p
    );

  const rates = (rate: Rate, change: (patch: Partial<Rate>) => void, isZone = false) => (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <label className="text-xs font-medium">
        {isZone ? 'Per-km fee override (blank = default)' : 'Per-km delivery fee (INR)'}
        <input
          type="number"
          required={!isZone}
          min="0"
          max="10000000"
          step="0.01"
          placeholder={isZone ? String(policy?.per_km_fee ?? 70) : undefined}
          value={rate.per_km_fee ?? ''}
          onChange={(e) => {
            const raw = e.target.value;
            change({ per_km_fee: isZone && raw === '' ? undefined : Number(raw) });
          }}
          className={input}
        />
      </label>
      <label className="text-xs font-medium">
        Base delivery fee (INR)
        <input
          type="number"
          required
          min="0"
          max="10000000"
          step="0.01"
          value={rate.base_fee}
          onChange={(e) => change({ base_fee: Number(e.target.value) })}
          className={input}
        />
      </label>
      <label className="text-xs font-medium">
        Additional fee per unit (INR)
        <input
          type="number"
          required
          min="0"
          max="10000000"
          step="0.01"
          value={rate.per_item_fee}
          onChange={(e) => change({ per_item_fee: Number(e.target.value) })}
          className={input}
        />
      </label>
      <label className="text-xs font-medium">
        Free delivery at subtotal (0 = off)
        <input
          type="number"
          required
          min="0"
          max="10000000"
          step="0.01"
          value={rate.free_above}
          onChange={(e) => change({ free_above: Number(e.target.value) })}
          className={input}
        />
      </label>
    </div>
  );

  return (
    <div className="space-y-5">
      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      )}
      <section className="space-y-4 rounded-2xl border bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2>Razorpay live readiness</h2>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
          >
            <RefreshCw size={15} />
            Refresh configuration
          </button>
        </div>
        {readiness ? (
          <>
            <p
              className={`rounded-lg p-3 text-sm ${
                readiness.live_ready ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'
              }`}
            >
              {readiness.live_ready
                ? 'Live keys and webhook secret are configured.'
                : readiness.configured
                  ? 'Payments are configured in ' + readiness.environment + ' mode.'
                  : 'Payments are not configured.'}
            </p>
            <p className="text-xs text-slate-500">
              Only Render stores the secret keys. Configure RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_MODE=live and
              RAZORPAY_WEBHOOK_SECRET there.
            </p>
            {!!readiness.missing?.length && <p className="text-xs">Missing or invalid: {readiness.missing.join(', ')}</p>}
            {!readiness.mode_matches && (
              <p className="text-sm text-red-800">RAZORPAY_MODE does not match the key type.</p>
            )}
            <p className="break-all text-xs">
              Webhook: https://ballanki-a1-furnitures.onrender.com{readiness.webhook_path}
            </p>
            <p className="text-xs text-slate-500">
              Enable payment.captured, payment.failed, order.paid, refund.processed and refund.failed events.
              Configuration readiness does not make a charge or verify Razorpay account activation.
            </p>
          </>
        ) : (
          <p className="text-sm">Checking payment configuration…</p>
        )}
      </section>

      {policy && (
        <form onSubmit={save} className="space-y-5 rounded-2xl border bg-white p-5">
          <h2>Delivery areas &amp; pricing</h2>
          <p className="text-sm leading-6 text-slate-500">
            Delivery is calculated on the server using one-way road distance (OpenStreetMap / OSRM with straight-line
            fallback) from your store origin to the customer&apos;s delivery PIN code, rounded to 2 decimal places.
            Existing orders keep their original charges.
          </p>

          <fieldset className="space-y-3 rounded-xl border bg-[#f7faf8] p-4">
            <legend className="px-1 text-sm font-semibold">Store dispatch origin</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-medium sm:col-span-2">
                Origin address / label
                <input
                  type="text"
                  maxLength={200}
                  value={policy.origin_label}
                  onChange={(e) => setPolicy({ ...policy, origin_label: e.target.value })}
                  className={input}
                />
              </label>
              <label className="text-xs font-medium">
                Origin PIN code (optional)
                <div className="mt-1 flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="e.g. 531033"
                    value={policy.origin_pincode}
                    onChange={(e) =>
                      setPolicy({ ...policy, origin_pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })
                    }
                    className="block w-full rounded-lg border bg-white p-3 text-sm"
                  />
                  <button
                    type="button"
                    disabled={locating}
                    onClick={() => void lookupOriginCoords()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border bg-white px-3 py-2 text-xs font-medium disabled:opacity-50"
                  >
                    <MapPin size={14} />
                    {locating ? 'Finding…' : 'Lookup'}
                  </button>
                </div>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-medium">
                  Latitude
                  <input
                    type="number"
                    required
                    min="-90"
                    max="90"
                    step="any"
                    value={policy.origin_latitude}
                    onChange={(e) => setPolicy({ ...policy, origin_latitude: Number(e.target.value) })}
                    className={input}
                  />
                </label>
                <label className="text-xs font-medium">
                  Longitude
                  <input
                    type="number"
                    required
                    min="-180"
                    max="180"
                    step="any"
                    value={policy.origin_longitude}
                    onChange={(e) => setPolicy({ ...policy, origin_longitude: Number(e.target.value) })}
                    className={input}
                  />
                </label>
              </div>
            </div>
          </fieldset>

          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={policy.allow_other_pincodes}
              onChange={(e) => setPolicy({ ...policy, allow_other_pincodes: e.target.checked })}
            />
            Accept delivery outside the zones below using standard rates
          </label>

          {rates(policy, (patch) => setPolicy({ ...policy, ...patch }))}

          <fieldset className="space-y-3 rounded-xl border bg-[#f7faf8] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">Delivery charge discounts (by cart value)</h3>
                <p className="text-xs text-slate-500">
                  Applies strictly above the cart value threshold, to <strong>delivery charges only</strong> (never to
                  product prices). Highest matching tier applies.
                </p>
              </div>
              <button
                type="button"
                disabled={policy.delivery_discounts.length >= 10}
                onClick={() =>
                  setPolicy({
                    ...policy,
                    delivery_discounts: [...policy.delivery_discounts, { min_subtotal: 100000, percent_off: 10 }],
                  })
                }
                className="inline-flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-xs"
              >
                <Plus size={14} />
                Add tier
              </button>
            </div>
            {policy.delivery_discounts.map((tier, index) => (
              <div key={index} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
                <label className="text-xs font-medium">
                  Cart value above (INR)
                  <input
                    type="number"
                    required
                    min="0"
                    max="10000000"
                    step="0.01"
                    value={tier.min_subtotal}
                    onChange={(e) => patchDiscount(index, { min_subtotal: Number(e.target.value) })}
                    className={input}
                  />
                </label>
                <label className="text-xs font-medium">
                  Delivery discount (% off delivery only)
                  <input
                    type="number"
                    required
                    min="0"
                    max="100"
                    step="0.01"
                    value={tier.percent_off}
                    onChange={(e) => patchDiscount(index, { percent_off: Number(e.target.value) })}
                    className={input}
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setPolicy({
                      ...policy,
                      delivery_discounts: policy.delivery_discounts.filter((_, i) => i !== index),
                    })
                  }
                  aria-label={`Remove discount tier ${index + 1}`}
                  className="rounded-lg border bg-white p-3"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </fieldset>

          <div className="flex items-center justify-between gap-3">
            <h3>PIN-code zones</h3>
            <button
              type="button"
              disabled={policy.zones.length >= 100}
              onClick={() =>
                setPolicy({
                  ...policy,
                  zones: [
                    ...policy.zones,
                    { name: '', prefixes: [], available: true, base_fee: 0, per_item_fee: 0, free_above: 0 },
                  ],
                })
              }
              className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
            >
              <Plus size={15} />
              Add zone
            </button>
          </div>
          {policy.zones.map((zone, index) => (
            <fieldset key={index} className="space-y-4 rounded-xl border bg-[#f7faf8] p-4">
              <div className="flex items-center justify-between">
                <strong className="text-sm">Zone {index + 1}</strong>
                <button
                  type="button"
                  onClick={() => setPolicy({ ...policy, zones: policy.zones.filter((_, i) => i !== index) })}
                  aria-label={`Remove delivery zone ${index + 1}`}
                  className="rounded border p-2"
                >
                  <Trash2 size={15} />
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm">
                  Zone name
                  <input
                    required
                    maxLength={100}
                    value={zone.name}
                    onChange={(e) => patchZone(index, { name: e.target.value })}
                    className={input}
                  />
                </label>
                <label className="text-sm">
                  PIN codes or prefixes, separated by commas
                  <input
                    required
                    value={zone.prefixes.join(', ')}
                    onChange={(e) => patchZone(index, { prefixes: e.target.value.split(',').map((x) => x.trim()) })}
                    className={input}
                  />
                  <span className="mt-1 block text-xs text-slate-500">
                    Use 6 digits for one PIN code or 2–5 digits for an area.
                  </span>
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={zone.available}
                  onChange={(e) => patchZone(index, { available: e.target.checked })}
                />
                Delivery is available in this zone
              </label>
              {rates(zone, (patch) => patchZone(index, patch), true)}
            </fieldset>
          ))}
          <button
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-[#214f40] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            <Save size={16} />
            {saving ? 'Saving…' : 'Save delivery policy'}
          </button>
        </form>
      )}
    </div>
  );
}
