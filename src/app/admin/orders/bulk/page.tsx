'use client';

import React, { useState, useRef, useEffect } from 'react';
import { UploadCloud, FileDown, CheckCircle2, AlertCircle, X, ChevronRight, Loader2, Database, TableIcon } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import * as XLSX from 'xlsx';

export default function BulkOrdersPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<any[]>([]);
  const [errors, setErrors] = useState<any[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<any>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

 const downloadTemplate = () => {
  window.location.href = '/api/orders/template';
};

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (!uploadedFile) return;
    
    setFile(uploadedFile);
    parseFile(uploadedFile);
  };

  const parseFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const rawData = XLSX.utils.sheet_to_json(ws);
        validateAndSetPreview(rawData as any[]);
      } catch (err) {
        setErrors([{ row: 0, msg: "Failed to parse file. Ensure it is a valid Excel format." }]);
      }
    };
    reader.readAsBinaryString(file);
  };

  const validateAndSetPreview = (data: any[]) => {
    const validRows: any[] = [];
    const validationErrors: any[] = [];

    data.forEach((row, idx) => {
       const rowNum = idx + 2; // Excel header is row 1
       let isValid = true;
       const mapped = {
  customerName: row.customerName || row.CustomerName || row['Customer Name'] || row.Name || '',
  phone:        row.phone        || row.Phone        || row.Phone1 || row['Phone Number'] || '',
  phone2:       row.phone2       || row.Phone2       || row['Phone 2'] || '',
  address:      row.address      || row.Address      || row.deliveryAddress || row.DeliveryAddress || row['Delivery Address'] || row.Location || '',
  city:         row.city         || row.City         || row.Governorate || row.Zone || 'Cairo',
  productName:  row.productName  || row.ProductName  || row['Product Name'] || row.Item || '',
  merchantName: row.merchantName || row.MerchantName || row['Merchant Name'] || row.Merchant || 'Default Merchant',
  shipmentType: (row.shipmentType || row.ShipmentType || row['Shipment Type'] || row.Type || 'DELIVERY').toString().toUpperCase(),
  quantity:     parseInt(row.quantity || row.Quantity || row.Qty || '1') || 1,
  amount:       parseFloat(row.amount || row.Amount || row['Amount (EGP)'] || row.COD || row.CODAmount || row.codAmount || '0') || 0,
  notes:        row.notes || row.Notes || row.Comment || row.Instructions || '',
};

       if (!mapped.customerName) { isValid = false; validationErrors.push({ row: rowNum, msg: 'CustomerName is required.' }); }
          if (!mapped.phone) { isValid = false; validationErrors.push({ row: rowNum, msg: 'Phone is required.' }); }
          else if (mapped.phone.toString().length < 8) { isValid = false; validationErrors.push({ row: rowNum, msg: 'Phone number format invalid.' }); }
          if (!mapped.address) { isValid = false; validationErrors.push({ row: rowNum, msg: 'Address is required.' }); }
          if (Number.isNaN(mapped.amount) || mapped.amount < 0) { isValid = false; validationErrors.push({ row: rowNum, msg: 'Amount must be a non-negative number.' }); }
       
       validRows.push({ ...mapped, _source: row, _valid: isValid, _rowNum: rowNum });
    });

    setPreview(validRows);
    setErrors(validationErrors);
  };

  const submitBatch = async () => {
  setIsUploading(true);

  try {
    const validOrders = preview.filter(r => r._valid);

    const res = await fetch('/api/orders/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orders: validOrders })
    });

    const data = await res.json();

    setUploadResult({
      success: true,
      message: `تم رفع ${validOrders.length} أوردر بنجاح`
    });

  } catch (err) {
    setUploadResult({
      success: false,
      message: 'حدث خطأ أثناء رفع الأوردرات'
    });
  }

  setIsUploading(false);
};

  return (
    <div className="space-y-6 animate-in fade-in">
       {/* Header */}
       <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-[var(--text)] flex items-center gap-3">
             <span className="bg-indigo-600 p-2.5 rounded-xl text-white shadow-lg shadow-indigo-600/20"><Database size={24} /></span>
             Bulk Import Hub
          </h1>
          <p className="text-[var(--muted)] font-medium mt-1">Ingest thousands of orders via Excel/CSV spreadsheets instantly.</p>
        </div>
        
        <div className="flex gap-3">
            <Button variant="ghost" onClick={downloadTemplate}>
               <FileDown size={18} /> Download Template
            </Button>
        </div>
      </div>

      {/* Upload Zone */}
      {!file && (
         <div 
           className="border-2 border-dashed border-indigo-200 dark:border-indigo-900/50 bg-indigo-50/50 dark:bg-indigo-900/10 rounded-3xl p-12 text-center group transition-all hover:bg-indigo-50 dark:hover:bg-indigo-900/20 relative cursor-pointer"
           onClick={() => fileInputRef.current?.click()}
         >
           <input type="file" accept=".xlsx, .xls, .csv" className="hidden" ref={fileInputRef} onChange={handleFileUpload} />
           <div className="w-20 h-20 bg-indigo-100 dark:bg-indigo-900/50 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform">
             <UploadCloud size={40} className="text-indigo-600 dark:text-indigo-400" />
           </div>
           <h3 className="text-xl font-bold text-slate-800 dark:text-slate-200 mb-2">Drag & Drop Spreadsheet Here</h3>
           <p className="text-[var(--muted)] font-medium max-w-sm mx-auto">Supports .xlsx, .xls, or CSV. Follow the dynamic template exact header format for optimal accuracy.</p>
         </div>
      )}

      {/* Preview Engine */}
      {file && preview.length > 0 && (
         <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl shadow-xl shadow-slate-200/50 dark:shadow-black/50 overflow-hidden">
            <div className="p-6 border-b border-[var(--border)] flex items-center justify-between">
               <div>
                  <h3 className="font-bold text-lg text-slate-800 dark:text-white flex items-center gap-2">
                    <TableIcon size={20} className="text-indigo-500"/> Data Validation Preview
                  </h3>
                  <p className="text-sm text-slate-500 font-medium">Found <span className="font-bold text-indigo-600 dark:text-indigo-400">{preview.length}</span> rows. Valid: {preview.filter(r => r._valid).length} | Invalid: {preview.filter(r => !r._valid).length}</p>
               </div>
               <div className="flex gap-3">
                  <Button variant="secondary" size="sm" onClick={() => { setFile(null); setPreview([]); setErrors([]); if(fileInputRef.current) fileInputRef.current.value=''; }}>Cancel</Button>
                  <Button
                     variant="primary"
                     onClick={submitBatch}
                     disabled={isUploading || preview.filter(r => r._valid).length === 0}
                     loading={isUploading}
                  >
                     <CheckCircle2 size={18} /> Process &amp; Insert
                  </Button>
               </div>
            </div>

            {/* Error Log */}
            {errors.length > 0 && (
               <div className="bg-red-50 dark:bg-red-900/20 max-h-40 overflow-y-auto p-4 border-b border-red-100 dark:border-red-900/30 text-sm font-medium text-red-600 dark:text-red-400 space-y-1">
                  {errors.slice(0,10).map((err, i) => (
                      <p key={`${err.row}-${i}`} className="flex items-center gap-2"><AlertCircle size={14}/> Row {err.row}: {err.msg}</p>
                  ))}
                  {errors.length > 10 && <p className="italic pl-6 pt-2 text-[var(--muted)]">...and {errors.length - 10} more errors.</p>}
               </div>
            )}

            {/* Data Grid */}
            <div className="overflow-x-auto max-h-[600px]">
               <table className="w-full text-left text-sm whitespace-nowrap">
                  <thead className="bg-[var(--bg)]/50 text-slate-500 font-bold sticky top-0 shadow-sm">
                     <tr>
                        <th className="px-6 py-3">Status</th>
                        <th className="px-6 py-3">Row</th>
                        <th className="px-6 py-3">Customer</th>
                        <th className="px-6 py-3">Phone</th>
                        <th className="px-6 py-3">Governorate</th>
                        <th className="px-6 py-3">Address</th>
                        <th className="px-6 py-3">COD</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                     {preview.slice(0, 100).map((r) => (
                        <tr key={r._rowNum} className={`hover:bg-[var(--hover-overlay)] ${!r._valid ? 'bg-red-50/50 dark:bg-red-900/10' : ''}`}>
                           <td className="px-6 py-3">
                              {r._valid ? <span className="bg-emerald-100 text-emerald-700 px-2.5 py-1 rounded-full text-xs font-bold">Valid</span> : <span className="bg-red-100 text-red-700 px-2.5 py-1 rounded-full text-xs font-bold w-full whitespace-normal">Invalid</span>}
                           </td>
                           <td className="px-6 py-3 text-slate-400 font-mono">#{r._rowNum}</td>
                           <td className="px-6 py-3 font-medium">{r.customerName}</td>
                           <td className="px-6 py-3 text-[var(--muted)]">{r.customerPhone}</td>
                           <td className="px-6 py-3 text-[var(--muted)]">{r.city}</td>
                           <td className="px-6 py-3 text-slate-500 truncate max-w-xs">{r.deliveryAddress}</td>
                           <td className="px-6 py-3 font-mono font-bold text-[var(--text)]">{r.codAmount}</td>
                        </tr>
                     ))}
                  </tbody>
               </table>
               {preview.length > 100 && (
                  <div className="p-4 text-center text-slate-500 text-sm font-medium bg-[var(--bg)]/50">
                     Showing 100 of {preview.length} rows...
                  </div>
               )}
            </div>
         </div>
      )}

      {/* Result Status */}
      {uploadResult && (
         <div className={`p-6 rounded-2xl border flex items-center justify-between ${uploadResult.success ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-400' : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800/50 text-red-800 dark:text-red-400'}`}>
            <div className="flex items-center gap-4">
               {uploadResult.success ? <CheckCircle2 size={32} /> : <AlertCircle size={32} />}
               <div>
                  <h3 className="font-bold text-lg">{uploadResult.success ? 'Bulk Injection Complete' : 'Upload Request Failed'}</h3>
                  <p className="opacity-90">{uploadResult.message}</p>
               </div>
            </div>
            {uploadResult.success && (
               <Button variant="ghost" onClick={() => setUploadResult(null)}>
                  Acknowledge
               </Button>
            )}
         </div>
      )}

    </div>
  );
}
