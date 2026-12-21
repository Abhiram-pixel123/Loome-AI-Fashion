import { useState } from 'react';
import { api, ApiError } from '../lib/api';
import { Input, Checkbox } from './ui/Field';
import { Button } from './ui/Button';
import type { Address } from '../types';

const EMPTY = { label: 'Home', fullName: '', phone: '', line1: '', line2: '', city: '', state: '', postalCode: '', isDefault: false };

export function AddressForm({ onSaved, onCancel }: { onSaved: (a: Address) => void; onCancel?: () => void }) {
  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: k === 'isDefault' ? e.target.checked : e.target.value });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const { address } = await api.post<{ address: Address }>('/me/addresses', { ...f, line2: f.line2 || undefined });
      onSaved(address);
      setF(EMPTY);
    } catch (err) {
      if (err instanceof ApiError && err.details) setErrors(err.details as Record<string, string>);
      else setErrors({ _: (err as Error).message });
    } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2" noValidate>
      <Input label="Full name" value={f.fullName} onChange={set('fullName')} error={errors.fullName} autoComplete="name" required />
      <Input label="Phone" value={f.phone} onChange={set('phone')} error={errors.phone} autoComplete="tel" inputMode="tel" required />
      <Input className="sm:col-span-2" label="Address line 1" value={f.line1} onChange={set('line1')} error={errors.line1} autoComplete="address-line1" required />
      <Input className="sm:col-span-2" label="Address line 2 (optional)" value={f.line2} onChange={set('line2')} autoComplete="address-line2" />
      <Input label="City" value={f.city} onChange={set('city')} error={errors.city} autoComplete="address-level2" required />
      <Input label="State" value={f.state} onChange={set('state')} error={errors.state} autoComplete="address-level1" required />
      <Input label="PIN code" value={f.postalCode} onChange={set('postalCode')} error={errors.postalCode} autoComplete="postal-code" inputMode="numeric" maxLength={6} required />
      <Input label="Label" value={f.label} onChange={set('label')} placeholder="Home, Work…" />
      <Checkbox label="Make this my default address" checked={f.isDefault} onChange={set('isDefault')} />
      {errors._ && <p className="text-sm text-danger sm:col-span-2">{errors._}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" loading={busy}>Save address</Button>
        {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>}
      </div>
    </form>
  );
}
