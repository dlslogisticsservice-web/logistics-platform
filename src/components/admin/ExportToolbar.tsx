'use client';

import React, { useState } from 'react';
import { Download, FileSpreadsheet, FileText, Cloud} from 'lucide-react';
import * as XLSX from 'xlsx';
import { useTranslation } from '@/components/I18nContext';

type ExportToolbarProps = {
   data: any[];
   filename?: string;
   moduleName?: string;
};

export default function ExportToolbar({ data, filename = 'Export_Data', moduleName = 'System' }: ExportToolbarProps) {
    const [isExporting, setIsExporting] = useState(false);
    const { t } = useTranslation();

    const handleExportExcel = () => {
       if (data.length === 0) return alert(t('export.noDataToExport'));
       const ws = XLSX.utils.json_to_sheet(data);
       const wb = XLSX.utils.book_new();
       XLSX.utils.book_append_sheet(wb, ws, "Data");
       XLSX.writeFile(wb, `${filename}_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    const handleExportCSV = () => {
       if (data.length === 0) return alert(t('export.noDataToExport'));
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
       if (data.length === 0) return alert(t('export.noDataToSync'));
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
             alert(`${t('export.sheetsApiError')}: ${result.message}`);
          }
       } catch (e: any) {
          alert(t('export.failedToSync'));
       } finally {
          setIsExporting(false);
       }
    };

    const btnCls = "ds-btn ds-btn-secondary text-sm font-bold disabled:opacity-50";
    return (
       <div className="flex items-center gap-2">
           <button onClick={handleExportCSV} className={btnCls}>
              <FileText size={16} /> {t('export.csv')}
           </button>
           <button onClick={handleExportExcel} className={btnCls}>
              <FileSpreadsheet size={16} style={{ color: 'var(--success)' }} /> {t('export.excel')}
           </button>
           <button onClick={handleGoogleSheetsSync} disabled={isExporting || data.length === 0} className={btnCls}>
              <Cloud size={16} style={{ color: 'var(--accent)' }} />
              {isExporting ? t('export.syncing') : t('export.googleSheetsApi')}
           </button>
       </div>
    );
}
