import { Package, Truck, CheckCircle2, Clock } from 'lucide-react';
import { getShipmentStatusLabel, normalizeShipmentStatus } from '@/lib/orders/status';

export default function StatusCard({ status, trackingId, address, customerName, isOutForDelivery }: any) {
  const getIcon = () => {
     const normalizedStatus = normalizeShipmentStatus(status);
     if (normalizedStatus === 'DELIVERED') return <CheckCircle2 className="text-emerald-500" size={32} />;
     if (normalizedStatus === 'OUT_FOR_DELIVERY') return <Truck className="text-indigo-500 animate-pulse" size={32} />;
     if (normalizedStatus === 'FAILED') return <Clock className="text-rose-500" size={32} />;
     return <Package className="text-amber-500" size={32} />;
  }

  const getStatusText = () => {
    return getShipmentStatusLabel(status);
  };

  const normalizedStatus = normalizeShipmentStatus(status);

  return (
    <div className="ds-card rounded-3xl p-6 md:p-8">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-8" style={{ borderBottom: "1px solid var(--border)" }}>
        <div>
          <p className="text-sm text-[var(--muted)] font-semibold uppercase tracking-wider mb-1">Tracking ID</p>
          <h2 className="text-2xl md:text-3xl font-bold font-mono text-[var(--text)]">
            {trackingId}
          </h2>
        </div>
        
        <div className={`px-6 py-4 rounded-2xl border flex flex-col min-w-[200px] ${normalizedStatus === 'DELIVERED' ? 'bg-emerald-50 border-emerald-100' : normalizedStatus === 'FAILED' ? 'bg-rose-50 border-rose-100 dark:bg-rose-900/20 dark:border-rose-800/50' : 'bg-indigo-50 border-indigo-100 dark:bg-indigo-900/20 dark:border-indigo-800/50'} `}>
          <span className={`text-sm font-semibold uppercase tracking-wider mb-1 ${normalizedStatus === 'DELIVERED' ? 'text-emerald-600' : normalizedStatus === 'FAILED' ? 'text-rose-600 dark:text-rose-400' : 'text-indigo-600 dark:text-indigo-400'}`}>Current Status</span>
          <div className="flex items-center gap-3">
            {getIcon()}
            <span className={`text-xl font-extrabold uppercase tracking-widest ${normalizedStatus === 'DELIVERED' ? 'text-emerald-700' : normalizedStatus === 'FAILED' ? 'text-rose-700 dark:text-rose-300' : 'text-indigo-700 dark:text-indigo-300'}`}>
              {getStatusText()}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-2">
        <p className="text-sm text-[var(--muted)] font-semibold">Delivery To</p>
        <p className="text-slate-800 dark:text-slate-200 font-medium text-lg leading-snug">{address}</p>
        <p className="text-[var(--muted)] dark:text-slate-500">Recipient: {customerName}</p>
      </div>
    </div>
  );
}
