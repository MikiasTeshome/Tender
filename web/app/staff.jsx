'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import './staff.css';

const ETHIOPIA_REGIONS = [
  'Addis Ababa',
  'Afar',
  'Amhara',
  'Benishangul-Gumuz',
  'Central Ethiopia',
  'Dire Dawa',
  'Gambela',
  'Harari',
  'Nationwide',
  'Oromia',
  'Sidama',
  'Somali',
  'South Ethiopia',
  'Southwest Ethiopia',
  'Tigray',
];

const CATEGORIES = [
  { id: 'public', label: 'Public tender', hint: 'Government / public procurement' },
  { id: 'ngo', label: 'NGO tender', hint: 'Donor and NGO notices' },
  { id: 'private', label: 'Private tender', hint: 'Private enterprise RFPs' },
  { id: 'vehicle', label: 'Vehicle lot', hint: 'Authorized fleet / auction photos' },
];

const listingFields = [
  ['title', 'Title', true],
  ['issuer', 'Issuer', true],
  ['reference', 'Procurement / lot reference'],
  ['lot', 'Lot number'],
  ['sourceUrl', 'Original notice URL', false, 'url'],
];

const vehicleIdentityFields = [
  ['make', 'Make', true],
  ['model', 'Model', true],
  ['year', 'Year'],
  ['mileage', 'Mileage'],
  ['location', 'Yard / vehicle location', true],
];

const vehicleOpsFields = [
  ['fuel', 'Fuel'],
  ['transmission', 'Transmission'],
  ['keys', 'Keys'],
  ['starter', 'Starter'],
  ['plate', 'Plate / documents'],
  ['contact', 'Contact desk'],
  ['visitingHours', 'Visiting hours'],
  ['cpo', 'CPO / bid bond'],
  ['reserve', 'Reserve price'],
];

const vehicleInspectFields = [
  ['engine', 'Engine'],
  ['gearbox', 'Gearbox'],
  ['body', 'Body / frame'],
  ['interior', 'Interior'],
  ['tyres', 'Tyres'],
];

const terms = {1: 'Monthly', 3: 'Quarterly', 6: 'Half-year', 12: 'Annual'};
const statusFilters = [
  ['all', 'All'],
  ['draft', 'Draft'],
  ['active', 'Active'],
  ['cancelled', 'Cancelled'],
];

function localDeadline(value) {
  const date = new Date(value);
  return value && Number.isFinite(date.valueOf())
    ? new Date(date.valueOf() + 10800000).toISOString().slice(0, 16)
    : '';
}

function statusBadge(status) {
  const key = status === 'active' || status === 'draft' || status === 'cancelled' ? status : '';
  return <span className={'staff-badge ' + key}>{status || 'unknown'}</span>;
}

function regionOptions(current) {
  const value = (current || '').trim();
  if (value && !ETHIOPIA_REGIONS.includes(value)) return [value, ...ETHIOPIA_REGIONS];
  return ETHIOPIA_REGIONS;
}

function categoryFromEntry(entry, queue, asVehicle) {
  if (asVehicle || entry?.vehicle || queue?.payload?.vehicle) return 'vehicle';
  const sector = entry?.sector || queue?.payload?.sector;
  if (sector === 'ngo' || sector === 'private' || sector === 'public') return sector;
  return 'public';
}

function PhotoPicker({ existingCount = 0, required }) {
  const [previews, setPreviews] = useState([]);
  const needsAuth = required || previews.length > 0;

  return (
    <div className="staff-photos">
      <label>
        {existingCount ? 'Replace photos (optional)' : 'Vehicle photos'}
        <input
          type="file"
          name="images"
          multiple
          required={required}
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => {
            const files = [...(event.target.files || [])].slice(0, 5);
            setPreviews((prev) => {
              for (const photo of prev) URL.revokeObjectURL(photo.url);
              return files.map((file) => ({
                name: file.name,
                url: URL.createObjectURL(file),
              }));
            });
          }}
        />
      </label>
      <p className="staff-note">
        Up to five JPEG, PNG, or WebP photos, 3 MB each. First photo is the public cover for paid vehicle lots.
        {existingCount ? ` Current gallery: ${existingCount} photo${existingCount === 1 ? '' : 's'}. Uploading replaces the whole set.` : ''}
      </p>
      {previews.length > 0 && (
        <div className="staff-photo-grid" aria-label="Selected photo preview">
          {previews.map((photo, index) => (
            <figure key={photo.url}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt={photo.name} />
              <figcaption>{index === 0 ? 'Cover' : `Photo ${index + 1}`}</figcaption>
            </figure>
          ))}
        </div>
      )}
      <label className="staff-check">
        <input name="authorized" type="checkbox" required={needsAuth} />
        The issuer supplied or authorized these photos
      </label>
    </div>
  );
}

export default function Admin({api, onBack}) {
  const [tab, setTab] = useState('listings');
  const [items, setItems] = useState([]);
  const [item, setItem] = useState(null);
  const [review, setReview] = useState(null);
  const [category, setCategory] = useState('public');
  const [formId, setFormId] = useState(0);
  const [plans, setPlans] = useState(null);
  const [message, setMessage] = useState('');
  const [messageTone, setMessageTone] = useState('ok');
  const [busy, setBusy] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');

  const vehicle = category === 'vehicle';

  const load = useCallback(async () => {
    if (tab === 'plans') setPlans(await api('plans'));
    else setItems(await api('admin/' + tab));
  }, [api, tab]);

  useEffect(() => {
    load().catch((error) => {
      setMessageTone('error');
      setMessage(error.message);
    });
  }, [load]);

  async function run(action) {
    setMessage('');
    setBusy(true);
    try {
      await action();
      window.scrollTo({top: 0, behavior: 'smooth'});
    } catch (error) {
      setMessageTone('error');
      setMessage(error.message || 'Request failed.');
      window.scrollTo({top: 0, behavior: 'smooth'});
    } finally {
      setBusy(false);
    }
  }

  function edit(entry, queue, nextCategory) {
    setItem(entry);
    setReview(queue);
    setCategory(nextCategory || categoryFromEntry(entry, queue, false));
    setFormId((id) => id + 1);
    setItems([]);
    setTab('listings');
    if (tab === 'listings') {
      void load().catch((error) => {
        setMessageTone('error');
        setMessage(error.message);
      });
    }
  }

  function chooseTab(next) {
    setTab(next);
    setItems([]);
    setMessage('');
    setItem(null);
    setReview(null);
  }

  const values = item
    ? {...item, ...item.details, status: item.workflowStatus ?? item.status}
    : {...review?.payload, ...(review?.payload?.details || {})};

  if (values.description == null && values.summary) values.description = values.summary;
  if (values.condition) values.condition = String(values.condition).toLowerCase();

  const listingRows = useMemo(() => {
    if (tab !== 'listings') return items;
    if (statusFilter === 'all') return items;
    return items.filter((entry) => entry.status === statusFilter);
  }, [items, statusFilter, tab]);

  const paymentRows = useMemo(() => {
    if (tab !== 'payments') return items;
    return [...items].sort((a, b) => Number(b.status === 'pending') - Number(a.status === 'pending'));
  }, [items, tab]);

  return <section className="staff-console">
    <div className="staff-split">
      <div>
        <p className="staff-eyebrow">Superadmin · Fanos Tender</p>
        <h1>Manage the directory</h1>
      </div>
      {onBack && <button type="button" className="staff-outline" onClick={onBack}>Back to site</button>}
    </div>

    <div className="staff-guide">
      <strong>Single-owner publishing</strong>
      <ol>
        <li>You are the Superadmin — issuers send notices/photos offline (Telegram, email); they do not log in here.</li>
        <li>Pick the directory category, fill the notice fields, and for vehicle lots upload authorized photos.</li>
        <li>Set status to Active (free or paid) when ready for the public directory.</li>
        <li>Verify bank payment references here after bidders submit them on the website.</li>
      </ol>
    </div>

    <div className="staff-tabs" role="tablist" aria-label="Superadmin sections">
      {[
        ['listings', 'Listings'],
        ['review', 'Import review'],
        ['payments', 'Payments'],
        ['plans', 'Plan settings'],
        ['audit', 'Audit history'],
      ].map(([key, label]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={key === tab}
          className={key === tab ? 'selected' : ''}
          onClick={() => chooseTab(key)}
        >
          {label}
        </button>
      ))}
    </div>

    {message && (
      <p role="status" className={'staff-callout' + (messageTone === 'error' ? ' staff-callout-error' : '')}>
        {message}
      </p>
    )}

    {tab === 'listings' && <>
      <div className="staff-split">
        <h2>
          {item ? 'Edit listing' : review ? 'Review imported notice' : vehicle ? 'New vehicle lot' : 'New tender'}
        </h2>
        <div className="staff-inline">
          <button type="button" className="staff-outline" onClick={() => edit(null, null, 'public')}>Clear form</button>
        </div>
      </div>

      <form
        key={formId}
        className="staff-stack"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const deadline = String(data.get('deadline') || '');
          if (!deadline) {
            setMessageTone('error');
            setMessage('Choose a closing date and time.');
            return;
          }
          data.set('deadline', deadline + ':00+03:00');
          data.set('vehicle', String(vehicle));
          data.set('sector', vehicle ? String(data.get('issuerSector') || 'public') : category);
          if (review) data.set('reviewKey', review.source_key);
          if (!vehicle && !String(data.get('sourceUrl') || '').trim()) {
            setMessageTone('error');
            setMessage('Add the original notice URL for this tender.');
            window.scrollTo({top: 0, behavior: 'smooth'});
            return;
          }
          if (vehicle && !String(data.get('instructions') || '').trim() && !String(data.get('sourceUrl') || '').trim()) {
            setMessageTone('error');
            setMessage('Add bidding instructions or the original notice URL for this vehicle lot.');
            window.scrollTo({top: 0, behavior: 'smooth'});
            return;
          }
          void run(async () => {
            await api('admin/listings' + (item ? '/' + item.id : ''), {method: item ? 'PUT' : 'POST', data});
            edit(null, null, category);
            setMessageTone('ok');
            setMessage('Listing saved.');
            await load();
          });
        }}
      >
        <fieldset className="staff-category">
          <legend>Directory category</legend>
          <div className="staff-category-grid" role="radiogroup" aria-label="Directory category">
            {CATEGORIES.map((option) => (
              <label key={option.id} className={'staff-category-card' + (category === option.id ? ' on' : '')}>
                <input
                  type="radio"
                  name="directoryCategory"
                  value={option.id}
                  checked={category === option.id}
                  onChange={() => setCategory(option.id)}
                />
                <strong>{option.label}</strong>
                <span>{option.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="staff-form-grid">
          {listingFields.map(([key, label, required, type]) => (
            <label key={key}>
              {label}{key === 'sourceUrl' && !vehicle ? ' (required)' : key === 'sourceUrl' && vehicle ? ' (or use bidding instructions)' : ''}
              <input
                name={key}
                type={type ?? 'text'}
                required={key === 'sourceUrl' ? !vehicle : required}
                defaultValue={values[key] ?? ''}
              />
            </label>
          ))}
          <label>
            Region
            <select name="region" required defaultValue={values.region ?? ''}>
              <option value="">Select region</option>
              {regionOptions(values.region).map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </label>
          {vehicle && (
            <label>
              Issuer sector
              <select name="issuerSector" defaultValue={values.sector ?? 'public'}>
                <option value="public">Public</option>
                <option value="ngo">NGO</option>
                <option value="private">Private</option>
              </select>
            </label>
          )}
          <label>
            Closing date and time (EAT)
            <input type="datetime-local" name="deadline" required defaultValue={localDeadline(values.deadline)} />
          </label>
          <label>
            Access
            <select name="access" defaultValue={values.access ?? (vehicle ? 'paid' : 'free')}>
              <option value="free">Free — full public details</option>
              <option value="paid">Paid — subscriber unlock</option>
            </select>
          </label>
          <p className="staff-note" style={{gridColumn: '1 / -1'}}>
            Use <strong>Paid</strong> when deadline, yard/notice URL, and bidding details must stay locked until membership.
            Use <strong>Free</strong> only for public samples or notices that anyone may open fully.
          </p>
          <label>
            Publish status
            <select name="status" defaultValue={values.status ?? 'draft'}>
              <option value="draft">Draft — staff only</option>
              <option value="active">Active — public directory</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>
        </div>

        <label>
          Notice details
          <textarea name="description" defaultValue={values.description ?? ''} placeholder={vehicle ? 'Lot description shown to entitled bidders' : 'Short summary of the tender'} />
        </label>

        {vehicle && <>
          <h3>Vehicle identity</h3>
          <div className="staff-form-grid">
            <label>
              Condition
              <select name="condition" required defaultValue={values.condition ?? ''}>
                <option value="">Choose a condition</option>
                <option value="used">Used</option>
                <option value="damaged">Damaged</option>
                <option value="salvage">Salvage</option>
              </select>
            </label>
            {vehicleIdentityFields.map(([key, label, required]) => (
              <label key={key}>
                {label}
                <input name={key} required={required} defaultValue={values[key] ?? ''} />
              </label>
            ))}
          </div>

          <h3>Yard & mechanics</h3>
          <div className="staff-form-grid">
            {vehicleOpsFields.map(([key, label]) => (
              <label key={key}>
                {label}
                <input name={key} defaultValue={values[key] ?? ''} />
              </label>
            ))}
          </div>

          <h3>Inspection report</h3>
          <div className="staff-form-grid">
            {vehicleInspectFields.map(([key, label]) => (
              <label key={key}>
                {label}
                <input name={key} defaultValue={values[key] ?? ''} />
              </label>
            ))}
          </div>
          <label>
            Inspection notes
            <textarea name="inspection" defaultValue={values.inspection ?? ''} />
          </label>
          <label>
            Verified bidding instructions
            <textarea name="instructions" defaultValue={values.instructions ?? ''} placeholder="How to bid with the issuer (required if no notice URL)" />
          </label>

          <h3>Authorized photos</h3>
          <PhotoPicker existingCount={item?.photos?.length || 0} required={!item?.photos?.length} />
        </>}

        <button type="submit" className="staff-primary" disabled={busy}>
          {busy ? 'Saving…' : item ? 'Save changes' : vehicle ? 'Publish vehicle lot' : 'Save tender'}
        </button>
      </form>

      <h3>Directory listings</h3>
      <div className="staff-filter" role="group" aria-label="Filter by status">
        {statusFilters.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={statusFilter === key ? 'on' : ''}
            onClick={() => setStatusFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {!listingRows.length && <div className="staff-empty">No listings in this filter.</div>}
      <ul className="staff-rows">
        {listingRows.map((entry) => (
          <li key={entry.id}>
            <span>
              <strong>{entry.title}</strong>
              {statusBadge(entry.status)}
              {entry.access === 'paid' && <span className="staff-badge paid">paid</span>}
              <br />
              <small>
                {entry.vehicle ? 'Vehicle' : entry.sector} · {entry.issuer} · {entry.region}
                {entry.vehicle ? ` · ${(entry.photos?.length || 0)} photos` : ''}
              </small>
            </span>
            <button
              type="button"
              className="staff-outline"
              onClick={() => {
                edit(entry, null);
                window.scrollTo(0, 0);
              }}
            >
              Edit
            </button>
          </li>
        ))}
      </ul>
    </>}

    {tab === 'review' && <>
      <h2>Import review</h2>
      <p className="staff-note">Incomplete feed notices wait here. Review opens the listing form so staff can finish and publish.</p>
      {!items.length && <div className="staff-empty">No notices waiting for review.</div>}
      <ul className="staff-rows">
        {items.map((entry) => (
          <li key={entry.source_key}>
            <span>
              <strong>{entry.payload?.title || entry.source_key}</strong>
              <br />
              <small>{entry.reason}</small>
            </span>
            <button type="button" className="staff-outline" onClick={() => {
              edit(null, entry);
              window.scrollTo(0, 0);
            }}>
              Review
            </button>
          </li>
        ))}
      </ul>
    </>}

    {tab === 'payments' && <>
      <h2>Payment verification</h2>
      <p className="staff-note">
        Bidders submit bank references on the website. Approve only after you confirm the deposit with the payment provider.
      </p>
      {!paymentRows.length && <div className="staff-empty">No payment references submitted.</div>}
      <ul className="staff-rows">
        {paymentRows.map((entry) => (
          <li key={entry.id}>
            <span>
              <strong>{entry.email}</strong>
              <span className={'staff-badge ' + (entry.status === 'pending' ? 'pending' : entry.status === 'approved' ? 'active' : 'cancelled')}>
                {entry.status}
              </span>
              <br />
              <small>
                {entry.reference} · {terms[entry.months]} · ETB {entry.price}
              </small>
            </span>
            {entry.status === 'pending' && (
              <div className="staff-inline">
                {['approved', 'rejected'].map((status) => (
                  <button
                    key={status}
                    type="button"
                    className={status === 'approved' ? 'staff-primary' : 'staff-outline'}
                    disabled={busy}
                    onClick={() => {
                      const ok = window.confirm(
                        status === 'approved'
                          ? 'Confirm that you verified this payment with the bank / payment provider.'
                          : 'Reject this payment reference?',
                      );
                      if (!ok) return;
                      void run(async () => {
                        await api('admin/payments/' + entry.id, {method: 'PUT', data: {status}});
                        await load();
                        setMessageTone('ok');
                        setMessage('Payment ' + status + '.');
                      });
                    }}
                  >
                    {status === 'approved' ? 'Approve' : 'Reject'}
                  </button>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </>}

    {tab === 'plans' && plans && (
      <form
        className="staff-stack"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const prices = Object.fromEntries(plans.plans.map(({months}) => [months, form.get(String(months))]));
          void run(async () => {
            await api('admin/plans', {method: 'PUT', data: {prices, instructions: form.get('instructions')}});
            await load();
            setMessageTone('ok');
            setMessage('Plans saved.');
          });
        }}
      >
        <h2>Plans and payment instructions</h2>
        <p className="staff-note">
          Set at least one ETB price and bank payment instructions before bidders can submit payment references.
          Blank prices disable that term. Instructions are shown on the website Profile screen.
          Replace any smoke/placeholder account number with the real CBE account before launch.
        </p>
        {plans?.instructions && /smoke|replace|1000123456789|REPLACE/i.test(plans.instructions) ? (
          <p className="staff-callout staff-callout-error" role="status">
            Payment instructions still look like a placeholder. Update the bank account number before client handoff.
          </p>
        ) : null}
        <div className="staff-form-grid">
          {plans.plans.map((plan) => (
            <label key={plan.months}>
              {terms[plan.months]} (ETB)
              <input name={plan.months} inputMode="decimal" defaultValue={plan.price ?? ''} placeholder="Leave blank to disable" />
            </label>
          ))}
        </div>
        <label>
          Payment instructions
          <textarea name="instructions" defaultValue={plans.instructions} />
        </label>
        <button type="submit" className="staff-primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save plans'}
        </button>
      </form>
    )}

    {tab === 'audit' && <>
      <h2>Audit history</h2>
      {!items.length && <div className="staff-empty">No audit events yet.</div>}
      <ul className="staff-rows">
        {items.map((entry) => (
          <li key={entry.id}>
            <span>{entry.action} · {entry.subject}</span>
            <small>{new Date(entry.created_at).toISOString()}</small>
          </li>
        ))}
      </ul>
    </>}
  </section>;
}
