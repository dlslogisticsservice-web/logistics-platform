'use client';

import React, { useState, useEffect } from 'react';

interface IncomingShipment {
  id: string;
  trackingId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  warehouseStatus: string;
  createdAt: string;
  warehouse: {
    id: string;
    name: string;
    location: string;
  };
}

interface WarehouseCounters {
  awaiting_receipt: number;
  received: number;
  sorting: number;
  ready_for_dispatch: number;
  returned: number;
}

interface IncomingShipmentsProps {
  warehouseId: string;
  warehouseName: string;
  branchId?: string;
  onRefresh?: () => void;
}

export default function IncomingShipmentsPanel({
  warehouseId,
  warehouseName,
  branchId = 'global',
  onRefresh,
}: IncomingShipmentsProps) {
  const [shipments, setShipments] = useState<IncomingShipment[]>([]);
  const [counters, setCounters] = useState<WarehouseCounters | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedShipment, setSelectedShipment] = useState<string | null>(null);
  const [receivingId, setReceivingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Load incoming shipments
  const loadShipments = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        warehouseId,
        branchId,
        warehouseStatus: 'PENDING_RECEIPT',
        search: search,
      });

      const res = await fetch(`/api/admin/warehouse/incoming?${params}`, {
        headers: { 'x-warehouse-id': warehouseId },
      });

      if (!res.ok) throw new Error('Failed to load incoming shipments');
      const data = await res.json();
      setShipments(data.data || []);

      // Also load counters
      await loadCounters();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Load warehouse counters
  const loadCounters = async () => {
    try {
      const res = await fetch(`/api/admin/warehouse/${warehouseId}/counters`);
      if (res.ok) {
        const data = await res.json();
        setCounters(data.data?.counters);
      }
    } catch (err) {
      console.error('Failed to load counters:', err);
    }
  };

  // Receive a shipment
  const handleReceiveShipment = async (orderId: string) => {
    setReceivingId(orderId);
    try {
      const res = await fetch(`/api/admin/warehouse/${warehouseId}/receive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          note: `Received at ${warehouseName}`,
        }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || 'Failed to receive shipment');
      }

      // Refresh shipments and counters
      await loadShipments();
      setSelectedShipment(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setReceivingId(null);
    }
  };

  useEffect(() => {
    loadShipments();
  }, [warehouseId, search]);

  return (
    <div className="warehouse-incoming-panel p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold mb-2">Incoming Shipments</h2>
        <p className="text-gray-600">{warehouseName}</p>
      </div>

      {/* Counters */}
      {counters && (
        <div className="grid grid-cols-5 gap-4 mb-6">
          <div className="bg-blue-50 rounded-lg p-4">
            <div className="text-gray-600 text-sm">Awaiting Receipt</div>
            <div className="text-3xl font-bold text-blue-600">{counters.awaiting_receipt}</div>
          </div>
          <div className="bg-green-50 rounded-lg p-4">
            <div className="text-gray-600 text-sm">Received</div>
            <div className="text-3xl font-bold text-green-600">{counters.received}</div>
          </div>
          <div className="bg-yellow-50 rounded-lg p-4">
            <div className="text-gray-600 text-sm">Sorting</div>
            <div className="text-3xl font-bold text-yellow-600">{counters.sorting}</div>
          </div>
          <div className="bg-purple-50 rounded-lg p-4">
            <div className="text-gray-600 text-sm">Ready to Dispatch</div>
            <div className="text-3xl font-bold text-purple-600">{counters.ready_for_dispatch}</div>
          </div>
          <div className="bg-red-50 rounded-lg p-4">
            <div className="text-gray-600 text-sm">Returned</div>
            <div className="text-3xl font-bold text-red-600">{counters.returned}</div>
          </div>
        </div>
      )}

      {/* Search and Filters */}
      <div className="mb-6 flex gap-4">
        <input
          type="text"
          placeholder="Search by tracking ID, customer name, or phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 px-4 py-2 border rounded-lg"
        />
        <button
          onClick={loadShipments}
          disabled={loading}
          className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      {/* Error */}
      {error && <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 text-red-700">{error}</div>}

      {/* Shipments List */}
      <div className="space-y-4">
        {shipments.length === 0 ? (
          <div className="text-center py-12 bg-gray-50 rounded-lg">
            <p className="text-gray-600">No incoming shipments awaiting receipt</p>
          </div>
        ) : (
          shipments.map((shipment) => (
            <div
              key={shipment.id}
              className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                selectedShipment === shipment.id
                  ? 'bg-blue-50 border-blue-300'
                  : 'bg-white hover:bg-gray-50 border-gray-200'
              }`}
              onClick={() => setSelectedShipment(selectedShipment === shipment.id ? null : shipment.id)}
            >
              <div className="flex justify-between items-start mb-3">
                <div>
                  <div className="font-bold text-lg">{shipment.trackingId}</div>
                  <div className="text-gray-600">{shipment.customerName}</div>
                  <div className="text-sm text-gray-500">{shipment.customerPhone}</div>
                </div>
                <div className="text-right">
                  <span className="inline-block px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm">
                    {shipment.warehouseStatus || 'PENDING_RECEIPT'}
                  </span>
                </div>
              </div>

              <div className="text-gray-600 text-sm mb-3">{shipment.deliveryAddress}</div>

              {/* Expanded details and receive action */}
              {selectedShipment === shipment.id && (
                <div className="mt-4 pt-4 border-t">
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <div className="text-gray-600 text-sm">Order ID</div>
                      <div className="font-mono text-sm">{shipment.id}</div>
                    </div>
                    <div>
                      <div className="text-gray-600 text-sm">Received</div>
                      <div className="text-sm">{new Date(shipment.createdAt).toLocaleDateString()}</div>
                    </div>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleReceiveShipment(shipment.id);
                    }}
                    disabled={receivingId === shipment.id}
                    className="w-full px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 font-semibold"
                  >
                    {receivingId === shipment.id ? 'Processing...' : 'Receive at Warehouse'}
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
