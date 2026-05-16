import { CheckCircle2, Clock, Truck } from 'lucide-react';
import { getShipmentStatusLabel, normalizeShipmentStatus } from '@/lib/orders/status';

const TIMELINE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

function formatTimestamp(value: string) {
  return TIMELINE_FORMATTER.format(new Date(value));
}

export default function Timeline({ timelineData, currentStatus }: { timelineData: any[], currentStatus: string }) {
  const normalizedCurrentStatus = normalizeShipmentStatus(currentStatus);
  const standardSteps = normalizedCurrentStatus === 'FAILED'
    ? ['CREATED', 'PICKUP_REQUESTED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'FAILED']
    : normalizedCurrentStatus === 'RETURNED'
      ? ['CREATED', 'PICKUP_REQUESTED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'RETURNED']
      : ['CREATED', 'PICKUP_REQUESTED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'];
  
  // Create a combined visual timeline.
  // We want to show all standard steps up to 'DELIVERED'.
  // If a step hasn't happened yet, we show it as pending/gray.
  const visualSteps = standardSteps.map((stepKey, index) => {
    const matchedEvent = timelineData.find((t) => normalizeShipmentStatus(String(t.status ?? '')) === stepKey);
    const isCompleted = !!matchedEvent;
    
    let title = getShipmentStatusLabel(stepKey);

    return {
      title,
      description: matchedEvent ? matchedEvent.description : '',
      timestamp: matchedEvent ? (matchedEvent.timestamp || matchedEvent.time || matchedEvent.createdAt) : null,
      completed: isCompleted,
      isLastCompleted: isCompleted && (!standardSteps[index + 1] || !timelineData.find((t) => normalizeShipmentStatus(String(t.status ?? '')) === standardSteps[index + 1]))
    };
  });

  return (
    <div className="pt-8">
      <h3 className="text-xl font-bold text-[var(--text)] mb-6">Delivery History</h3>
      
      <div className="relative pl-4 md:pl-8 space-y-8">
        {/* Vertical rule line */}
        <div className="absolute left-[27px] md:left-[43px] top-6 bottom-6 w-0.5" style={{ background: "var(--border)" }}></div>

        {visualSteps.map((step: any) => {
          return (
          <div key={step.title} className={`relative flex items-start gap-6 transition-opacity duration-300 ${step.completed ? 'opacity-100' : 'opacity-40 grayscale'}`}>
            <div className="relative z-10 shrink-0">
              {step.completed ? (
                <div style={{ borderColor: "var(--surface-primary)" }} className={`w-10 h-10 rounded-full flex items-center justify-center border-4
                  ${step.isLastCompleted && step.title !== 'Delivered' ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/40 ring-4 ring-indigo-50 dark:ring-indigo-900/20' : 'bg-emerald-500 text-white shadow-sm'}`}>
                  {step.isLastCompleted && step.title !== 'Delivered' ? <Truck size={16} /> : <CheckCircle2 size={18} />}
                </div>
              ) : (
                <div style={{ background: "var(--surface-2)", borderColor: "var(--surface-primary)" }} className="w-10 h-10 rounded-full border-4 flex items-center justify-center text-[var(--muted)] shadow-inner">
                  <Clock size={16} />
                </div>
              )}
            </div>
            
            <div className="pt-2">
              <h4 className={`text-lg font-bold ${step.completed ? 'text-[var(--text)]' : 'text-[var(--muted)]'}`}>
                {step.title}
              </h4>
              {step.description && <p className="text-[var(--muted)] mt-1">{step.description}</p>}
              {step.timestamp && (
                <p className="text-sm font-medium text-[var(--muted)] mt-2 flex items-center gap-1.5">
                  <Clock size={14} />
                  {formatTimestamp(step.timestamp)}
                </p>
              )}
            </div>
          </div>
        )})}
      </div>
    </div>
  );
}
