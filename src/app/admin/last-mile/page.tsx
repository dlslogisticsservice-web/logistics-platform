const drivers = [
  { id: 1, name: 'Ahmed Hassan',   status: 'IN_TRANSIT', location: 'Nasr City, Cairo' },
  { id: 2, name: 'Khaled Ibrahim', status: 'AVAILABLE',  location: 'Maadi, Cairo' },
  { id: 3, name: 'Omar Salah',     status: 'AVAILABLE',  location: 'Giza' },
  { id: 4, name: 'Yusuf Tarek',    status: 'OFFLINE',    location: 'Heliopolis, Cairo' },
];

const badge: Record<string, string> = {
  AVAILABLE:  'bg-emerald-100 text-emerald-700',
  IN_TRANSIT: 'bg-blue-100 text-blue-700',
  OFFLINE:    'bg-slate-100 text-slate-500',
};

export default function LastMilePage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black text-[var(--text)]">Last Mile Management</h1>

      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-sm">
        <table className="w-full text-sm text-left">
          <thead className="bg-[var(--bg)]/50 border-b border-[var(--border)] text-[var(--muted)]">
            <tr>
              <th className="px-6 py-4 font-semibold">Driver Name</th>
              <th className="px-6 py-4 font-semibold">Status</th>
              <th className="px-6 py-4 font-semibold">Location</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {drivers.map(d => (
              <tr key={d.id} className="hover:bg-[var(--hover-overlay)]/50 transition-colors">
                <td className="px-6 py-4 font-semibold text-[var(--text)]">{d.name}</td>
                <td className="px-6 py-4">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${badge[d.status]}`}>
                    {d.status.replace('_', ' ')}
                  </span>
                </td>
                <td className="px-6 py-4 text-[var(--muted)]">{d.location}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
