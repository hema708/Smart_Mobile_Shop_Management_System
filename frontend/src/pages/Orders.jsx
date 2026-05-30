import React, { useState, useEffect, useMemo } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  flexRender,
  createColumnHelper,
} from '@tanstack/react-table';
import { apiGet, apiPut } from '../constants/api';
import { Search, RefreshCw, ShoppingCart, User, Calendar, IndianRupee, MapPin, Phone, Check, X } from 'lucide-react';

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sorting, setSorting] = useState([]);
  const [pagination, setPagination] = useState({
    pageIndex: 0,
    pageSize: 10,
  });
  const [totalRecords, setTotalRecords] = useState(0);
  const [actionLoading, setActionLoading] = useState(null);

  const columnHelper = createColumnHelper();

  const filteredData = useMemo(() => {
    if (!searchTerm) return orders;
    return orders.filter(order => {
      const customer = customers.find(c => c.id === order.customer_id);
      const product = products.find(p => p.id === order.product_id);
      const customerName = customer ? customer.name.toLowerCase() : '';
      const productName = product ? product.name.toLowerCase() : '';
      const searchLower = searchTerm.toLowerCase();
      
      return (
        order.id.toString().includes(searchLower) ||
        customerName.includes(searchLower) ||
        productName.includes(searchLower) ||
        order.quantity.toString().includes(searchLower) ||
        order.total_price.toString().includes(searchLower) ||
        new Date(order.sale_date).toLocaleDateString().includes(searchLower)
      );
    });
  }, [orders, customers, products, searchTerm]);


  const columns = useMemo(
    () => [
      columnHelper.accessor('id', {
        header: 'Order ID',
        cell: (info) => info.getValue(),
        size: 80,
      }),
      columnHelper.accessor('customer_id', {
        header: 'Customer Details',
        cell: (info) => {
          const customer = customers.find(c => c.id === info.getValue());
          return (
            <div className="flex flex-col">
              <div className="flex items-center">
                <User size={14} className="mr-2 text-blue-600" />
                <span className="font-medium">{customer ? customer.name : `Customer ${info.getValue()}`}</span>
              </div>
              {customer && customer.email && (
                <span className="text-xs text-gray-500 mt-1">{customer.email}</span>
              )}
              {customer && customer.phone && (
                <div className="flex items-center mt-1">
                  <Phone size={12} className="mr-1 text-gray-400" />
                  <span className="text-xs text-gray-500">{customer.phone}</span>
                </div>
              )}
              {customer && customer.address && (
                <div className="flex items-center mt-1">
                  <MapPin size={12} className="mr-1 text-gray-400" />
                  <span className="text-xs text-gray-500">{customer.address}</span>
                </div>
              )}
            </div>
          );
        },
        size: 250,
      }),
      columnHelper.accessor('product_id', {
        header: 'Product',
        cell: (info) => {
          const product = products.find(p => p.id === info.getValue());
          return (
            <div className="flex items-center">
              <ShoppingCart size={14} className="mr-2 text-green-600" />
              <span className="font-medium">{product ? product.name : `Product ${info.getValue()}`}</span>
            </div>
          );
        },
        size: 200,
      }),
      columnHelper.accessor('quantity', {
        header: 'Quantity',
        cell: (info) => (
          <span className="font-medium text-blue-600">
            {info.getValue()}
          </span>
        ),
        size: 100,
      }),
      columnHelper.accessor('total_price', {
        header: 'Total',
        cell: (info) => (
          <div className="flex items-center">
            <IndianRupee size={14} className="text-green-600" />
            <span className="font-medium text-green-600">
               {parseFloat(info.getValue()).toFixed(2)}
            </span>
          </div>
        ),
        size: 120,
      }),
      columnHelper.accessor('sale_date', {
        header: 'Order Date',
        cell: (info) => (
          <div className="flex items-center">
            <Calendar size={14} className="mr-2 text-gray-600" />
            <span className="text-sm text-gray-600">
              {new Date(info.getValue()).toLocaleDateString()}
            </span>
          </div>
        ),
        size: 120,
      }),
      columnHelper.display({
        id: 'actions',
        header: 'Actions',
        cell: (info) => (
          <div className="flex space-x-2">
            <button
              onClick={() => handleStatusUpdate(info.row.original, 'delivered')}
              className="text-green-600 hover:text-green-900 p-1"
              title="Mark as Delivered"
              disabled={actionLoading === info.row.original.id}
            >
              <Check size={16} />
            </button>
            <button
              onClick={() => handleStatusUpdate(info.row.original, 'cancelled')}
              className="text-red-600 hover:text-red-900 p-1"
              title="Cancel Order"
              disabled={actionLoading === info.row.original.id}
            >
              <X size={16} />
            </button>
          </div>
        ),
        size: 100,
      }),
    ],
    [customers, products, actionLoading]
  );

  const fetchOrders = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const params = {
        page: pagination.pageIndex + 1,
        size: pagination.pageSize,
      };

      const response = await apiGet('/api/sales-inventory/orders', params);
      
      if (response.items) {
        setOrders(response.items);
        setTotalRecords(response.total);
      } else {
        setError('Failed to fetch orders');
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to fetch orders');
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    try {
      const response = await apiGet('/api/sales-inventory/products');
      if (response.items) {
        setProducts(response.items);
      }
    } catch (err) {
      console.error('Failed to fetch products:', err);
    }
  };

  const fetchCustomers = async () => {
    try {
      const response = await apiGet('/api/sales-inventory/customers');
      if (response) {
        setCustomers(response);
      }
    } catch (err) {
      console.error('Failed to fetch customers:', err);
    }
  };

  useEffect(() => {
    fetchOrders();
    fetchProducts();
    fetchCustomers();
  }, [pagination]);

  const handleStatusUpdate = async (order, newStatus) => {
    try {
      setActionLoading(order.id);
      
      const updateData = {
        status: newStatus
      };

      await apiPut(`/api/sales-inventory/sales/${order.id}`, updateData);
      
      // Refresh orders after update
      fetchOrders();
      
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update order status');
    } finally {
      setActionLoading(null);
    }
  };

  const table = useReactTable({
    data: filteredData,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    state: {
      sorting,
      pagination,
    },
    manualPagination: true,
    manualSorting: true,
    pageCount: Math.ceil(totalRecords / pagination.pageSize),
  });

  const handleRefresh = () => {
    fetchOrders();
  };


  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <div className="flex">
          <div className="text-red-600">
            <p className="font-medium">Error loading orders</p>
            <p className="text-sm">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Pending Orders</h1>
          <p className="text-gray-600">Manage pending orders and update their status</p>
        </div>

        {/* Controls */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
            <div className="flex-1 max-w-md">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  placeholder="Search orders..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleRefresh}
                className="flex items-center gap-2 px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors"
              >
                <RefreshCw size={16} />
                Refresh
              </button>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                {table.getHeaderGroups().map(headerGroup => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map(header => (
                      <th
                        key={header.id}
                        className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                        style={{ width: header.getSize() }}
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {table.getRowModel().rows.length > 0 ? (
                  table.getRowModel().rows.map(row => (
                    <tr key={row.id} className="hover:bg-gray-50">
                      {row.getVisibleCells().map(cell => (
                        <td key={cell.id} className="px-6 py-4 whitespace-nowrap">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={columns.length} className="px-6 py-12 text-center text-gray-500">
                      <div className="flex flex-col items-center">
                        <ShoppingCart size={48} className="text-gray-300 mb-4" />
                        <p className="text-lg font-medium">No pending orders found</p>
                        <p className="text-sm">All orders have been processed.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {table.getPageCount() > 1 && (
            <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
              <div className="flex-1 flex justify-between sm:hidden">
                <button
                  onClick={() => table.previousPage()}
                  disabled={!table.getCanPreviousPage()}
                  className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <button
                  onClick={() => table.nextPage()}
                  disabled={!table.getCanNextPage()}
                  className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
              <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-gray-700">
                    Showing{' '}
                    <span className="font-medium">{table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1}</span>
                    {' '}to{' '}
                    <span className="font-medium">
                      {Math.min(
                        (table.getState().pagination.pageIndex + 1) * table.getState().pagination.pageSize,
                        totalRecords
                      )}
                    </span>
                    {' '}of{' '}
                    <span className="font-medium">{totalRecords}</span>
                    {' '}results
                  </p>
                </div>
                <div>
                  <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                    <button
                      onClick={() => table.previousPage()}
                      disabled={!table.getCanPreviousPage()}
                      className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Previous
                    </button>
                    <button
                      onClick={() => table.nextPage()}
                      disabled={!table.getCanNextPage()}
                      className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Next
                    </button>
                  </nav>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Orders;
