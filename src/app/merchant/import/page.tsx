'use client';

import { useState, useEffect, useRef } from 'react';
import { Upload, FileSpreadsheet, Download, Check, X, AlertCircle } from 'lucide-react';
import * as XLSX from 'xlsx';

type PreviewRow = { customerName: string; phone: string; address: string; city: string; amount: number; notes: string; _valid: boolean; _error?: string };

export default function MerchantImportPage() {
  const [merchantId, setMerchantId] = useState('');
  const [preview, setPreview]       = useState<PreviewRow[]>([]);
  const [file, setFile]             = useState<File | null>(null);
  const [uploading, setUploading]   = useState(false);
  const [result, setResult]         = useState<{ success: number; failed: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const s = localStorage.getItem('dls_merchant_session');
      if (s) setMerchantId(JSON.parse(s).merchantId);
    } catch {}
  }, []);

  function downloadTemplate() { window.location.href = '/api/orders/template'; }

  function parseFile(f: File) {
    setFile(f); setResult(null);
    const reader = new FileReader();
    reader.onload = (e) => {
      const wb   = XLSX.read(e.target?.result, { type: 'array' });
      const ws   = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { raw: false, defval: '', blankrows: false }) as any[];
      const mapped: PreviewRow[] = rows.map(row => {
        const customerName = row.customerName || row.CustomerName || row.Name || '';
        const phone        = row.phone || row.Phone || '';
        const address      = row.address || row.Address || row.deliveryAddress || '';
        const city         = row.city || row.City || 'Cairo';
        const amount       = parseFloat(row.amount || row.Amount || row.COD || '0') || 0;
        const notes        = row.notes || row.Notes || '';
        const errors: string[] = [];
        if (!customerName) errors.push('اسم العميل مطلوب');
        if (!phone || phone.replace(/\D/g,'').length < 8) errors.push('رقم هاتف غير صحيح');
        if (!address) errors.push('العنوان مطلوب');
        return { customerName, phone, address, city, amount, notes, _valid: errors.length === 0, _error: errors.join(' | ') };
      });
      setPreview(mapped);
    };
    reader.readAsArrayBuffer(f);
  }

  async function submit() {
    const valid = preview.filter(r => r._valid);
    if (!valid.length || !merchantId) return;
    setUploading(true);
    try {
      const orders = valid.map(r => ({ customerName: r.customerName, phone: r.phone, address: r.address, city: r.city, amount: String(r.amount), notes: r.notes, merchantName: '', merchantId }));
      const res  = await fetch('/api/orders/bulk', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orders }) });
      const data = await res.json();
      setResult({ success: data.successCount || 0, failed: data.failedCount || 0 });
      if ((data.successCount || 0) > 0) { setPreview([]); setFile(null); }
    } catch { setResult({ success: 0, failed: valid.length }); }
    finally { setUploading(false); }
  }

  const validCount   = preview.filter(r => r._valid).length;
  const invalidCount = preview.filter(r => !r._valid).length;

  return (
    <div style={{ padding: 24, maxWidth: 900, margin: '0 auto' }}>
      <h1 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 900, color: 'var(--text)' }}>رفع أوردرات بالجملة</h1>
      <p style={{ margin: '0 0 24px', color: 'var(--muted)', fontSize: 13 }}>ارفع ملف Excel لإضافة أوردرات متعددة دفعة واحدة</p>

      {/* Download template */}
      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 16, padding: 16, marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <FileSpreadsheet size={20} color="#22c55e" />
          <div>
            <p style={{ margin: 0, fontWeight: 700, color: 'var(--text)', fontSize: 14 }}>حمّل التمبليت أولاً</p>
            <p style={{ margin: '2px 0 0', color: 'var(--muted)', fontSize: 12 }}>استخدم هذا الملف لإدخال البيانات بالتنسيق الصحيح</p>
          </div>
        </div>
        <button onClick={downloadTemplate}
          style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#16a34a20', color: '#4ade80', border: '1px solid #16a34a50', borderRadius: 10, padding: '8px 14px', cursor: 'pointer', fontWeight: 700, fontSize: 13 }}>
          <Download size={14} /> تحميل التمبليت
        </button>
      </div>

      {/* Upload zone */}
      <div
        onClick={() => fileRef.current?.click()}
        onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) parseFile(f); }}
        style={{ border: '2px dashed var(--border)', borderRadius: 16, padding: '32px 20px', textAlign: 'center', cursor: 'pointer', marginBottom: 16, background: 'var(--card)', transition: 'all .15s' }}>
        <Upload size={28} color="var(--muted)" style={{ marginBottom: 8 }} />
        <p style={{ margin: 0, fontWeight: 700, color: 'var(--text)' }}>{file ? file.name : 'اسحب الملف هنا أو اضغط للاختيار'}</p>
        <p style={{ margin: '6px 0 0', color: 'var(--muted)', fontSize: 12 }}>Excel أو CSV</p>
        <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }}
          onChange={e => { const f = e.target.files?.[0]; if (f) parseFile(f); }} />
      </div>

      {/* Result */}
      {result && (
        <div style={{ background: result.success > 0 ? '#052e16' : '#450a0a', border: `1px solid ${result.success > 0 ? '#16a34a' : '#991b1b'}`, borderRadius: 14, padding: '14px 18px', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
          {result.success > 0 ? <Check size={18} color="#4ade80" /> : <X size={18} color="#f87171" />}
          <p style={{ margin: 0, fontWeight: 700, color: result.success > 0 ? '#4ade80' : '#f87171' }}>
            {result.success > 0 ? `✅ تم إضافة ${result.success} أوردر بنجاح!` : '❌ فشل رفع الأوردرات'}
            {result.failed > 0 && ` • ${result.failed} فشل`}
          </p>
        </div>
      )}

      {/* Preview */}
      {preview.length > 0 && (
        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 20, overflow: 'hidden' }}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: 'var(--text)' }}>معاينة الملف</h2>
              <p style={{ margin: '3px 0 0', fontSize: 12, color: 'var(--muted)' }}>
                <span style={{ color: '#4ade80' }}>{validCount} صح</span>
                {invalidCount > 0 && <> · <span style={{ color: '#f87171' }}>{invalidCount} خطأ</span></>}
              </p>
            </div>
            <button onClick={submit} disabled={uploading || validCount === 0}
              style={{ display: 'flex', alignItems: 'center', gap: 6, background: validCount > 0 ? 'var(--primary)' : 'var(--border)', color: '#fff', border: 'none', borderRadius: 10, padding: '9px 18px', fontWeight: 700, fontSize: 13, cursor: validCount > 0 ? 'pointer' : 'not-allowed', opacity: uploading ? 0.7 : 1 }}>
              <Upload size={14} />
              {uploading ? 'جاري الرفع...' : `رفع ${validCount} أوردر`}
            </button>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ background: 'var(--background)', borderBottom: '1px solid var(--border)' }}>
                  {['', 'الاسم', 'الهاتف', 'العنوان', 'المدينة', 'COD', 'ملاحظات'].map(h => (
                    <th key={h} style={{ padding: '9px 12px', textAlign: 'right', fontWeight: 700, color: 'var(--muted)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: row._valid ? 'transparent' : '#450a0a20' }}>
                    <td style={{ padding: '9px 12px' }}>
                      {row._valid
                        ? <Check size={14} color="#4ade80" />
                        : <span title={row._error}><AlertCircle size={14} color="#f87171" /></span>}
                    </td>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontWeight: 600 }}>{row.customerName}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--muted)', direction: 'ltr' as const }}>{row.phone}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--muted)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.address}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--muted)' }}>{row.city}</td>
                    <td style={{ padding: '9px 12px', color: '#3b82f6', fontWeight: 700 }}>{row.amount > 0 ? `${row.amount} EGP` : '—'}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--muted)' }}>{row.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
