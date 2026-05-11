'use client';

import React, { useState, useEffect } from 'react';

interface ActivityItem {
  id: string;
  timestamp: string;
  orderId: string;
  trackingId: string;
  customerName: string;
  status: string;
  note: string;
  actorId?: string;
  actorType?: string;
}

interface ActivityFeedProps {
  warehouseId: string;
  warehouseName: string;
  limit?: number;
  refreshInterval?: number;
}

export default function WarehouseActivityFeed({
  warehouseId,
  warehouseName,
  limit = 20,
  refreshInterval = 30000, // 30 seconds
}: ActivityFeedProps) {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadActivity = async () => {
    try {
      const params = new URLSearchParams({ limit: limit.toString() });
      const res = await fetch(`/api/admin/warehouse/${warehouseId}/activity-feed?${params}`);

      if (!res.ok) throw new Error('Failed to load activity feed');

      const data = await res.json();
      setActivities(data.data || []);
      setError(null);
    } catch (err: any) {
      setError(err.message);
      console.error('Activity feed error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadActivity();
    const interval = setInterval(loadActivity, refreshInterval);
    return () => clearInterval(interval);
  }, [warehouseId, limit, refreshInterval]);

  const getStatusColor = (status: string) => {
    switch (status.toUpperCase()) {
      case 'RECEIVED_AT_WAREHOUSE':
        return 'bg-green-100 text-green-800';
      case 'SORTING':
        return 'bg-yellow-100 text-yellow-800';
      case 'READY_FOR_DISPATCH':
        return 'bg-purple-100 text-purple-800';
      case 'RETURNED_TO_WAREHOUSE':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = (status: string) => {
    return status
      .replace(/_/g, ' ')
      .split(' ')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  return (
    <div className="warehouse-activity-feed p-6 bg-white rounded-lg border">
      <div className="mb-6">
        <h3 className="text-xl font-bold mb-1">Recent Activity</h3>
        <p className="text-gray-600 text-sm">{warehouseName}</p>
      </div>

      {error && <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 text-red-700 text-sm">{error}</div>}

      {loading && activities.length === 0 && (
        <div className="text-center py-8">
          <div className="text-gray-600">Loading activity...</div>
        </div>
      )}

      {activities.length === 0 && !loading && (
        <div className="text-center py-8">
          <div className="text-gray-600">No recent activity</div>
        </div>
      )}

      {activities.length > 0 && (
        <div className="space-y-4">
          {activities.map((activity, index) => (
            <div key={activity.id} className="flex gap-4">
              {/* Timeline line */}
              {index < activities.length - 1 && (
                <div className="flex flex-col items-center">
                  <div className="w-3 h-3 bg-blue-600 rounded-full"></div>
                  <div className="w-0.5 h-16 bg-gray-300"></div>
                </div>
              )}
              {index === activities.length - 1 && (
                <div className="flex flex-col items-center">
                  <div className="w-3 h-3 bg-blue-600 rounded-full"></div>
                </div>
              )}

              {/* Activity content */}
              <div className="flex-1 pb-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-semibold">{activity.trackingId}</div>
                    <div className="text-sm text-gray-600">{activity.customerName}</div>
                    {activity.note && <div className="text-sm text-gray-700 mt-1">{activity.note}</div>}
                  </div>
                  <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(activity.status)}`}>
                    {getStatusLabel(activity.status)}
                  </span>
                </div>
                <div className="flex gap-4 mt-2 text-xs text-gray-500">
                  <span>{new Date(activity.timestamp).toLocaleTimeString()}</span>
                  {activity.actorType && <span>by {activity.actorType}</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
