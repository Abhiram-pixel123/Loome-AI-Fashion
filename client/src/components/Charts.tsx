import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { money } from '../lib/format';

/**
 * Single-series charts only (one hue each), thin marks, recessive axes,
 * hover tooltips. Each chart has a visually-hidden table for screen readers.
 */
const INK = '#6E1F2E';
const AXIS = { fontSize: 11, fill: '#857C71' };

function SrTable({ rows, x, y, fmt }: { rows: Record<string, unknown>[]; x: string; y: string; fmt?: (n: number) => string }) {
  return (
    <table className="sr-only"><tbody>{rows.map((r, i) => <tr key={i}><th>{String(r[x])}</th><td>{fmt ? fmt(Number(r[y])) : String(r[y])}</td></tr>)}</tbody></table>
  );
}

export function TrendLine({ data, x, y, isMoney, height = 220 }: { data: Record<string, unknown>[]; x: string; y: string; isMoney?: boolean; height?: number }) {
  const fmt = (n: number) => (isMoney ? money(n) : String(n));
  return (
    <div>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#E2D9CB" strokeDasharray="3 3" />
          <XAxis dataKey={x} tick={AXIS} axisLine={false} tickLine={false} />
          <YAxis tick={AXIS} axisLine={false} tickLine={false} width={isMoney ? 70 : 32} tickFormatter={(v) => (isMoney ? `₹${Math.round(v / 100000)}k` : v)} allowDecimals={false} />
          <Tooltip formatter={(v) => fmt(Number(v))} contentStyle={{ borderRadius: 12, border: '1px solid #E2D9CB', fontSize: 12 }} cursor={{ stroke: '#857C71', strokeDasharray: '3 3' }} />
          <Line type="linear" dataKey={y} stroke={INK} strokeWidth={2} dot={{ r: 4, fill: INK, stroke: '#fff', strokeWidth: 2 }} activeDot={{ r: 5 }} />
        </LineChart>
      </ResponsiveContainer>
      <SrTable rows={data} x={x} y={y} fmt={fmt} />
    </div>
  );
}

export function Bars({ data, x, y, isMoney, horizontal, height = 220 }: { data: Record<string, unknown>[]; x: string; y: string; isMoney?: boolean; horizontal?: boolean; height?: number }) {
  const fmt = (n: number) => (isMoney ? money(n) : String(n));
  return (
    <div>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ top: 8, right: 12, left: 0, bottom: 0 }} barCategoryGap={horizontal ? 6 : '28%'}>
          <CartesianGrid vertical={horizontal} horizontal={!horizontal} stroke="#E2D9CB" strokeDasharray="3 3" />
          {horizontal ? (
            <>
              <XAxis type="number" tick={AXIS} axisLine={false} tickLine={false} allowDecimals={false} tickFormatter={(v) => (isMoney ? `₹${Math.round(v / 100000)}k` : v)} />
              <YAxis type="category" dataKey={x} tick={AXIS} axisLine={false} tickLine={false} width={130} />
            </>
          ) : (
            <>
              <XAxis dataKey={x} tick={AXIS} axisLine={false} tickLine={false} />
              <YAxis tick={AXIS} axisLine={false} tickLine={false} width={isMoney ? 70 : 32} allowDecimals={false} tickFormatter={(v) => (isMoney ? `₹${Math.round(v / 100000)}k` : v)} />
            </>
          )}
          <Tooltip formatter={(v) => fmt(Number(v))} contentStyle={{ borderRadius: 12, border: '1px solid #E2D9CB', fontSize: 12 }} cursor={{ fill: '#1A171408' }} />
          <Bar dataKey={y} fill={INK} radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={horizontal ? 16 : 36} />
        </BarChart>
      </ResponsiveContainer>
      <SrTable rows={data} x={x} y={y} fmt={fmt} />
    </div>
  );
}

export function Meter({ value, label }: { value: number; label: string }) {
  const pct = Math.min(100, Math.round(value * 100));
  const tone = value >= 1 ? 'bg-danger' : value >= 0.8 ? 'bg-amber-500' : 'bg-sage';
  return (
    <div>
      <div className="flex justify-between text-xs"><span className="text-muted">{label}</span><span className="font-medium tabular-nums">{pct}%</span></div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-paper-2" role="meter" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className={`h-full rounded-full ${tone} transition-all`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Card({ title, children, action, className = '' }: { title: string; children: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <section className={`card p-5 ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-sans text-sm font-semibold">{title}</h2>{action}</div>
      {children}
    </section>
  );
}

export function Table({ head, children, empty }: { head: string[]; children: React.ReactNode; empty?: boolean }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead><tr className="border-b border-line text-left text-xs text-muted">{head.map((h, i) => <th key={i} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line/70">{children}</tbody>
      </table>
      {empty && <p className="p-8 text-center text-sm text-muted">Nothing here yet.</p>}
    </div>
  );
}
export const Td = ({ children, className = '' }: { children?: React.ReactNode; className?: string }) => <td className={`px-4 py-3 align-middle ${className}`}>{children}</td>;
