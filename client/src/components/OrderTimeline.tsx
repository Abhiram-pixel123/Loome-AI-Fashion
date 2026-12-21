import clsx from 'clsx';
import { Check } from 'lucide-react';
import type { OrderDetail, OrderStatus } from '../types';
import { dateTime } from '../lib/format';

const FLOW: { s: OrderStatus; label: string }[] = [
  { s: 'PLACED', label: 'Order placed' }, { s: 'PAYMENT_CONFIRMED', label: 'Payment confirmed' }, { s: 'SELLER_ACCEPTED', label: 'Accepted by designer' },
  { s: 'MATERIAL_PREPARATION', label: 'Material preparation' }, { s: 'CUTTING', label: 'Cutting' }, { s: 'STITCHING', label: 'Stitching' },
  { s: 'EMBROIDERY', label: 'Embroidery / printing' }, { s: 'QUALITY_CHECK', label: 'Quality check' }, { s: 'PACKAGING', label: 'Packaging' },
  { s: 'SHIPPED', label: 'Shipped' }, { s: 'DELIVERED', label: 'Delivered' },
];

export const STATUS_TONE: Record<OrderStatus, 'neutral' | 'gold' | 'green' | 'red' | 'amber'> = {
  PLACED: 'neutral', PAYMENT_CONFIRMED: 'amber', SELLER_ACCEPTED: 'gold', MATERIAL_PREPARATION: 'gold', CUTTING: 'gold', STITCHING: 'gold', EMBROIDERY: 'gold',
  QUALITY_CHECK: 'gold', PACKAGING: 'gold', SHIPPED: 'gold', DELIVERED: 'green', CANCELLED: 'red', REJECTED: 'red',
};

/** Production tracking timeline. Optional stages (embroidery) only show if they happened. */
export function OrderTimeline({ order }: { order: Pick<OrderDetail, 'status' | 'stages' | 'trackingCarrier' | 'trackingNumber'> }) {
  const reached = new Map(order.stages.map((s) => [s.status, s]));
  const terminal = order.status === 'CANCELLED' || order.status === 'REJECTED';
  const steps = FLOW.filter((f) => f.s !== 'EMBROIDERY' || reached.has('EMBROIDERY'));
  const currentIdx = steps.findIndex((f) => f.s === order.status);
  return (
    <ol className="relative space-y-0">
      {steps.map((step, i) => {
        const done = reached.has(step.s) && (terminal || i <= currentIdx);
        const current = !terminal && i === currentIdx;
        const stage = reached.get(step.s);
        return (
          <li key={step.s} className="relative flex gap-4 pb-6 last:pb-0">
            {i < steps.length - 1 && <span className={clsx('absolute left-[11px] top-6 h-[calc(100%-12px)] w-px', done && i < currentIdx ? 'bg-ink' : 'bg-line')} aria-hidden />}
            <span className={clsx('relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px]', done ? 'border-ink bg-ink text-paper' : 'border-line bg-paper text-muted', current && 'ring-4 ring-gold-soft')}>
              {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <div className="min-w-0">
              <p className={clsx('text-sm', done ? 'font-medium text-ink' : 'text-muted')}>{step.label}{current && <span className="ml-2 text-xs font-normal text-oxblood">Current</span>}</p>
              {stage && <p className="text-xs text-muted">{dateTime(stage.createdAt)}{stage.note ? ` · ${stage.note}` : ''}</p>}
              {step.s === 'SHIPPED' && order.trackingNumber && <p className="text-xs text-ink-2">{order.trackingCarrier} · {order.trackingNumber}</p>}
            </div>
          </li>
        );
      })}
      {terminal && (
        <li className="flex gap-4">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-danger text-[10px] text-white">✕</span>
          <p className="text-sm font-medium text-danger">{order.status === 'REJECTED' ? 'Declined by designer' : 'Cancelled'}{order.stages.find((s) => s.status === order.status)?.note ? ` · ${order.stages.find((s) => s.status === order.status)?.note}` : ''}</p>
        </li>
      )}
    </ol>
  );
}
