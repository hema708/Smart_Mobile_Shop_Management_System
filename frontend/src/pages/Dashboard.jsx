import React, { useEffect, useMemo, useState } from 'react';
import { authService } from '../services/authService';
import { API_BASE_URL } from '../constants/config';

const currency = (value) => {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'RS', maximumFractionDigits: 0 }).format(value || 0);
  } catch {
    return `Rs${(value || 0).toLocaleString()}`;
  }
};

const Dashboard = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState({ total_sales: 0, todays_sales: 0, total_orders: 0, active_users: 0 });
  const [dailySales, setDailySales] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [lowStock, setLowStock] = useState({ items: [], threshold: 5, limit: 10 });
  const [repairsSummary, setRepairsSummary] = useState({ total_repairs: 0, today_repairs: 0, month_repairs: 0, pending: 0, in_progress: 0, completed: 0 });
  const [recentRepairs, setRecentRepairs] = useState([]);

  useEffect(() => {
    let isMounted = true;
    async function load() {
      setLoading(true);
      setError('');
      const authHeaders = () => {
        try {
          const possibleToken = authService.getToken();
          console.log(possibleToken);
          
          return possibleToken
            ? { 'Authorization': `Bearer ${possibleToken}` }
            : {};
        } catch {
          return {};
        }
      };
      try {
        const headers = { 'Accept': 'application/json', ...authHeaders() };
        const base = API_BASE_URL?.replace(/\/$/, '') || '';
        const [summaryRes, dailyRes, topProductsRes, lowStockRes, repairsSummaryRes, recentRepairsRes] = await Promise.all([
          fetch(`${base}/api/dashboard/cards/summary`, { headers }),
          fetch(`${base}/api/dashboard/sales/daily?days=30`, { headers }),
          fetch(`${base}/api/dashboard/sales/top-products?days=30&limit=5`, { headers }),
          fetch(`${base}/api/dashboard/inventory/low-stock?threshold=10&limit=10`, { headers }),
          fetch(`${base}/api/dashboard/repairs/summary`, { headers }),
          fetch(`${base}/api/dashboard/repairs/recent?limit=5`, { headers }),
        ]);

        if (!summaryRes.ok || !dailyRes.ok || !topProductsRes.ok || !lowStockRes.ok || !repairsSummaryRes.ok || !recentRepairsRes.ok) {
          throw new Error('Failed to load dashboard data');
        }

        const [summaryJson, dailyJson, topProductsJson, lowStockJson, repairsSummaryJson, recentRepairsJson] = await Promise.all([
          summaryRes.json(),
          dailyRes.json(),
          topProductsRes.json(),
          lowStockRes.json(),
          repairsSummaryRes.json(),
          recentRepairsRes.json(),
        ]);

        if (!isMounted) return;
        setSummary(summaryJson);
        setDailySales(dailyJson);
        setTopProducts(topProductsJson);
        setLowStock(lowStockJson);
        setRepairsSummary(repairsSummaryJson);
        setRecentRepairs(recentRepairsJson);
      } catch (e) {
        if (!isMounted) return;
        setError(e.message || 'Unexpected error');
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    load();
    return () => {
      isMounted = false;
    };
  }, []);

  const dailyMax = useMemo(() => Math.max(0, ...dailySales.map(d => d.total || 0)), [dailySales]);

  return (
    <div className="space-y-6 p-5">
      <div className="bg-white rounded-lg shadow p-6">
        <h1 className="text-2xl font-bold text-gray-800 mb-4">Dashboard</h1>
        {error ? (
          <p className="text-red-600">{error}</p>
        ) : (
          <p className="text-gray-600">Welcome to the Point of Sale Management System Dashboard.</p>
        )}
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <span className="text-2xl">📦</span>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Income</p>
              <p className="text-2xl font-semibold text-gray-900">{loading ? '—' : currency(summary.total_sales)}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <span className="text-2xl">💰</span>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Today's Income</p>
              <p className="text-2xl font-semibold text-gray-900">{loading ? '—' : currency(summary.todays_sales)}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-2 bg-yellow-100 rounded-lg">
              <span className="text-2xl">LS</span>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Low Stock Items</p>
              <p className="text-2xl font-semibold text-gray-900">{loading ? '—' : (lowStock.count ?? (lowStock.items?.length || 0))}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-2 bg-red-100 rounded-lg">
              <span className="text-2xl">👥</span>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Active Users</p>
              <p className="text-2xl font-semibold text-gray-900">{loading ? '—' : summary.active_users}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg shadow p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-800">Daily Sales (30 days)</h2>
            <span className="text-sm text-gray-500">Max: {currency(dailyMax)}</span>
          </div>
          <div className="h-48 flex items-end space-x-1">
            {dailySales.map((d, idx) => {
              const height = dailyMax > 0 ? Math.max(2, Math.round((d.total / dailyMax) * 160)) : 2;
              return (
                <div key={idx} className="flex-1 flex flex-col items-center">
                  <div className="w-full bg-blue-500 rounded-t" style={{ height }} title={`${d.date}: ${currency(d.total)}`}></div>
                </div>
              );
            })}
          </div>
          <div className="mt-2 text-xs text-gray-500">Last updated {new Date().toLocaleString()}</div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">Top Products (30 days)</h2>
          <div className="space-y-3">
            {topProducts.length === 0 && (
              <p className="text-sm text-gray-500">No sales yet.</p>
            )}
            {topProducts.map((p, idx) => (
              <div key={idx} className="flex items-center justify-between">
                <span className="text-sm text-gray-700">{p.name}</span>
                <span className="text-sm font-medium text-gray-900">x{p.quantity}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">Repairs Summary</h2>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="p-3 bg-gray-50 rounded">
              <div className="text-gray-600">Today</div>
              <div className="text-gray-900 font-semibold">{repairsSummary.today_repairs}</div>
            </div>
            <div className="p-3 bg-gray-50 rounded">
              <div className="text-gray-600">This Month</div>
              <div className="text-gray-900 font-semibold">{repairsSummary.month_repairs}</div>
            </div>
            <div className="p-3 bg-gray-50 rounded">
              <div className="text-gray-600">Pending</div>
              <div className="text-gray-900 font-semibold">{repairsSummary.pending}</div>
            </div>
            <div className="p-3 bg-gray-50 rounded">
              <div className="text-gray-600">In Progress</div>
              <div className="text-gray-900 font-semibold">{repairsSummary.in_progress}</div>
            </div>
            <div className="p-3 bg-gray-50 rounded">
              <div className="text-gray-600">Completed</div>
              <div className="text-gray-900 font-semibold">{repairsSummary.completed}</div>
            </div>
            <div className="p-3 bg-gray-50 rounded">
              <div className="text-gray-600">Total Repairs</div>
              <div className="text-gray-900 font-semibold">{repairsSummary.total_repairs}</div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6 lg:col-span-2">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">Recent Repairs</h2>
          <div className="divide-y">
            {recentRepairs.length === 0 && (
              <p className="text-sm text-gray-500">No recent repairs.</p>
            )}
            {recentRepairs.map((r) => (
              <div key={r.id} className="py-2 flex items-center justify-between text-sm">
                <div className="text-gray-700">{r.brand} {r.model}</div>
                <div className="text-gray-500">{new Date(r.request_date).toLocaleDateString()}</div>
                <span className="px-2 py-1 rounded text-xs bg-gray-100 text-gray-700">{r.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard; 