'use client';

import React, { useState } from 'react';
import { Download, FileSpreadsheet, FileText, Cloud} from 'lucide-react';
import * as XLSX from 'xlsx';

type ExportToolbarProps = {
   data: any[];
   filename?: string;
   moduleName?: string;
};

export default function ExportToolbar({ data, filename = 'Export_Data', moduleName = 'System' }: ExportToolbarProps) {
    const [isExporting, setIsExporting] = useState(false);

    const handleExportExcel = () => {
       if (data.length === 0) return alert("No data to export");
       const ws = XLSX.utils.json_to_sheet(data);
       const wb = XLSX.utils.book_new();
       XLSX.utils.book_append_sheet(wb, ws, "Data");
       XLSX.writeFile(wb, `${filename}_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    const handleExportCSV = () => {
       if (data.length === 0) return alert("No data to export");
       const ws = XLSX.utils.json_to_sheet(data);
       const csv = XLSX.utils.sheet_to_csv(ws);
       
       const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
       const url = URL.createObjectURL(blob);
       const a = document.createElement('a');
       a.href = url;
       a.download = `${filename}_${new Date().toISOString().split('T')[0]}.csv`;
       a.click();
       URL.revokeObjectURL(url);
    };

    const handleGoogleSheetsSync = async () => {
       if (data.length === 0) return alert("No data to sync");
       setIsExporting(true);
       try {
          const res = await fetch('/api/export/google-sheets', {
             method: 'POST',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({ moduleName, data: data.slice(0, 1000) }) // Prevent huge memory locks
          });
          const result = await res.json();
          if (result.success) {
             window.open(result.sheetUrl, '_blank');
          } else {
             alert(`Sheets API Error: ${result.message}`);
          }
       } catch (e: any) {
          alert('Failed to synchronize with Google Sheets API');
       } finally {
          setIsExporting(false);
       }
    };

    const btnCls = "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-bold transition-colors border disabled:opacity-50";
    return (
       <div className="flex items-center gap-2">
           <button onClick={handleExportCSV} className={btnCls} style={{ background: "var(--card)", borderColor: "var(--border)", color: "var(--text)" }}>
              <FileText size={16} /> CSV
           </button>
           <button onClick={handleExportExcel} className={btnCls} style={{ background: "var(--card)", borderColor: "var(--border)", color: "var(--text)" }}>
              <FileSpreadsheet size={16} className="text-emerald-500" /> Excel
           </button>
           <button onClick={handleGoogleSheetsSync} disabled={isExporting || data.length === 0} className={btnCls} style={{ background: "var(--card)", borderColor: "var(--border)", color: "var(--text)" }}>
              <Cloud size={16} className="text-blue-500" />
              {isExporting ? 'Syncing...' : 'G-Sheets API'}
           </button>
       </div>
    );
}
