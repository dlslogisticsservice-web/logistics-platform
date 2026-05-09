/**
 * Generates a stable React key for an item in a list.
 * Priority: id -> trackingId -> driverId -> name-index -> index
 */
export function getSafeKey(item: any, index: number): string {
  if (!item) return `idx-${index}`;
  
  const id = item.id || item.trackingId || item.driverId || item.orderId || item._id;
  if (id) return String(id);
  
  if (item.name) return `${item.name}-${index}`;
  if (item.title) return `${item.title}-${index}`;
  if (item.label) return `${item.label}-${index}`;
  if (item.key) return String(item.key);

  return `idx-${index}`;
}
