import React, { useState } from 'react';
import { API_BASE_URL } from '../constants/config';
import { authService } from '../services/authService';

export default function Reports(){
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const headers = () => {
    const token = authService.getToken();
    return {
      'Accept': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    };
  };

  const withParams = (url) => {
    const base = API_BASE_URL?.replace(/\/$/, '') || '';
    const params = new URLSearchParams();
    const normalize = (d, isEnd) => {
      try {
        if (!d) return '';
        const dt = new Date(d);
        if (Number.isNaN(dt.getTime())) return '';
        if (isEnd) {
          dt.setHours(23, 59, 59, 999);
        } else {
          dt.setHours(0, 0, 0, 0);
        }
        return dt.toISOString();
      } catch {
        return '';
      }
    };
    const sd = normalize(startDate, false);
    const ed = normalize(endDate, true);
    if (sd) params.append('start_date', sd);
    if (ed) params.append('end_date', ed);
    const qs = params.toString();
    return qs ? `${base}${url}?${qs}` : `${base}${url}`;
  };

  const saveFile = (blob, filename) => {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  const downloadSummary = async () => {
    setLoading(true); setError('');
    try {
      const res = await fetch(withParams('/api/reports/summary/csv'), { headers: headers() });
      if (!res.ok) throw new Error('Failed to fetch summary');
      const blob = await res.blob();
      saveFile(blob, `summary_${startDate || 'all'}_${endDate || 'all'}.csv`);
    } catch (e) {
      setError(e.message || 'Unexpected error');
    } finally {
      setLoading(false);
    }
  };

  const toCSV = (rows, columns) => {
    const esc = (v) => {
      if (v === null || v === undefined) return '';
      const s = String(v).replace(/"/g, '""');
      return /[",\n]/.test(s) ? `"${s}"` : s;
    };
    const header = columns.map(c => esc(c.header)).join(',');
    const lines = rows.map(r => columns.map(c => esc(c.accessor(r))).join(','));
    return [header, ...lines].join('\n');
  };

  const downloadSalesCSV = async () => {
    setLoading(true); setError('');
    try {
      const url = withParams('/api/reports/sales/csv') + `${(startDate || endDate) ? '&' : '?'}delimiter=%2C`;
      const res = await fetch(url, { headers: headers() });
      if (!res.ok) throw new Error('Failed to fetch sales');
      const blob = await res.blob();
      saveFile(blob, `sales_${startDate || 'all'}_${endDate || 'all'}.csv`);
    } catch (e) {
      setError(e.message || 'Unexpected error');
    } finally {
      setLoading(false);
    }
  };

  const downloadRepairsCSV = async () => {
    setLoading(true); setError('');
    try {
      const url = withParams('/api/reports/repairs/csv') + `${(startDate || endDate) ? '&' : '?'}delimiter=%2C`;
      const res = await fetch(url, { headers: headers() });
      if (!res.ok) throw new Error('Failed to fetch repairs');
      const blob = await res.blob();
      saveFile(blob, `repairs_${startDate || 'all'}_${endDate || 'all'}.csv`);
    } catch (e) {
      setError(e.message || 'Unexpected error');
    } finally {
      setLoading(false);
    }
  };

  const downloadProductsCSV = async () => {
    setLoading(true); setError('');
    try {
      const base = API_BASE_URL?.replace(/\/$/, '') || '';
      const res = await fetch(`${base}/api/reports/products/csv?delimiter=%2C`, { headers: headers() });
      if (!res.ok) throw new Error('Failed to fetch products');
      const blob = await res.blob();
      saveFile(blob, `products_all.csv`);
    } catch (e) {
      setError(e.message || 'Unexpected error');
    } finally {
      setLoading(false);
    }
  };

  const downloadUsersCSV = async () => {
    setLoading(true); setError('');
    try {
      const base = API_BASE_URL?.replace(/\/$/, '') || '';
      const res = await fetch(`${base}/api/reports/users/csv?delimiter=%2C`, { headers: headers() });
      if (!res.ok) throw new Error('Failed to fetch users');
      const blob = await res.blob();
      saveFile(blob, `users_all.csv`);
    } catch (e) {
      setError(e.message || 'Unexpected error');
    } finally {
      setLoading(false);
    }
  };

  const downloadSalesXLSX = async () => {
    setLoading(true); setError('');
    try {
      const url = withParams('/api/reports/sales/xlsx');
      const res = await fetch(url, { headers: headers() });
      if (!res.ok) throw new Error('Failed to fetch sales xlsx');
      const blob = await res.blob();
      saveFile(blob, `sales_${startDate || 'all'}_${endDate || 'all'}.xlsx`);
    } catch (e) {
      setError(e.message || 'Unexpected error');
    } finally {
      setLoading(false);
    }
  };

  const downloadRepairsXLSX = async () => {
    setLoading(true); setError('');
    try {
      const url = withParams('/api/reports/repairs/xlsx');
      const res = await fetch(url, { headers: headers() });
      if (!res.ok) throw new Error('Failed to fetch repairs xlsx');
      const blob = await res.blob();
      saveFile(blob, `repairs_${startDate || 'all'}_${endDate || 'all'}.xlsx`);
    } catch (e) {
      setError(e.message || 'Unexpected error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 p-5">
      <div className="bg-white rounded-lg shadow p-6">
        <h1 className="text-2xl font-bold text-gray-800 mb-4">Reports</h1>
        <p className="text-gray-600">Export summary, sales, and repair data.</p>
      </div>

      <div className="bg-white rounded-lg shadow p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm text-gray-600 mb-1">Start Date</label>
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full border rounded px-3 py-2" />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">End Date</label>
            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full border rounded px-3 py-2" />
          </div>
          <div className="flex items-end">
            <button onClick={() => { setStartDate(''); setEndDate(''); }} className="px-4 py-2 bg-gray-100 rounded border">Clear</button>
          </div>
        </div>

        {error && <div className="text-red-600 text-sm">{error}</div>}

        <div className="flex flex-wrap gap-3">
          <button onClick={downloadSummary} disabled={loading} className="px-4 py-2 bg-blue-600 text-white rounded disabled:opacity-50">Download Summary (CSV)</button>
          <button onClick={downloadSalesCSV} disabled={loading} className="px-4 py-2 bg-green-600 text-white rounded disabled:opacity-50">Download Sales (CSV)</button>
          <button onClick={downloadRepairsCSV} disabled={loading} className="px-4 py-2 bg-indigo-600 text-white rounded disabled:opacity-50">Download Repairs (CSV)</button>
          <button onClick={downloadProductsCSV} disabled={loading} className="px-4 py-2 bg-amber-600 text-white rounded disabled:opacity-50">Download Products (CSV)</button>
          <button onClick={downloadUsersCSV} disabled={loading} className="px-4 py-2 bg-slate-700 text-white rounded disabled:opacity-50">Download Users (CSV)</button>
          
        </div>

        {loading && <div className="text-sm text-gray-500">Preparing your file...</div>}
      </div>
    </div>
  );
}