import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  flexRender,
  createColumnHelper,
} from '@tanstack/react-table';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { apiGet, apiPost } from '../constants/api';
import { Search, Plus, X, User, Calendar, IndianRupee, CreditCard, RefreshCw, FileText, ShoppingCart, Wrench, Filter } from 'lucide-react';
import { authService } from '../services/authService';

const AllPayments = () => {
  // Get current user and check if they are admin or customer
  const currentUser = authService.getCurrentUser();
  const isAdmin = currentUser?.role_id === 1;
  const isCustomer = currentUser?.role_id === 2; // Assuming role_id 2 is for customers

  const [payments, setPayments] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [repairRequests, setRepairRequests] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sorting, setSorting] = useState([]);
  const [pagination, setPagination] = useState({
    pageIndex: 0,
    pageSize: 10,
  });
  const [totalRecords, setTotalRecords] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState(null);
  const [modalSuccess, setModalSuccess] = useState(false);
  const [filters, setFilters] = useState({
    payment_type: '',
    payment_method: '',
    start_date: '',
    end_date: '',
  });

  // State to store customer data for logged-in user
  const [userCustomer, setUserCustomer] = useState(null);

  // Form validation schema
  const schema = yup.object().shape({
    customer_id: yup.number().required('Customer is required').positive('Customer is required'),
    payment_type: yup.string().required('Payment type is required').oneOf(['sales', 'repair'], 'Invalid payment type'),
    reference_id: yup.number().required('Reference is required').positive('Reference is required'),
    amount: yup.number().required('Amount is required').positive('Amount must be positive'),
    payment_method: yup.string().required('Payment method is required').oneOf(['cash', 'online'], 'Invalid payment method'),
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
    clearErrors,
  } = useForm({
    resolver: yupResolver(schema),
    defaultValues: {
      customer_id: '',
      payment_type: '',
      reference_id: '',
      amount: '',
      payment_method: '',
    },
  });

  const columnHelper = createColumnHelper();

  const getPaymentMethodBadge = (method) => {
    const methodConfig = {
      'cash': 'bg-green-100 text-green-800 border-green-200',
      'online': 'bg-blue-100 text-blue-800 border-blue-200',
    };
    
    return (
      <span className={`px-2 py-1 text-xs font-medium rounded-full border ${methodConfig[method] || 'bg-gray-100 text-gray-800 border-gray-200'}`}>
        {method === 'cash' ? 'Cash on Delivery' : 'Online Payment'}
      </span>
    );
  };

  const getPaymentTypeBadge = (type) => {
    const typeConfig = {
      'sales': 'bg-purple-100 text-purple-800 border-purple-200',
      'repair': 'bg-orange-100 text-orange-800 border-orange-200',
    };
    
    return (
      <span className={`px-2 py-1 text-xs font-medium rounded-full border ${typeConfig[type] || 'bg-gray-100 text-gray-800 border-gray-200'}`}>
        {type === 'sales' ? 'Sales' : 'Repair'}
      </span>
    );
  };

  const columns = useMemo(
    () => [
      columnHelper.accessor('id', {
        header: 'Payment ID',
        cell: (info) => (
          <div className="flex items-center">
            <CreditCard size={14} className="mr-2 text-blue-600" />
            <span className="font-medium">#{info.getValue()}</span>
          </div>
        ),
        size: 100,
      }),
      columnHelper.accessor('payment_type', {
        header: 'Type',
        cell: (info) => getPaymentTypeBadge(info.getValue()),
        size: 100,
      }),
      columnHelper.accessor('customer_name', {
        header: 'Customer',
        cell: (info) => {
          const payment = info.row.original;
          return (
            <div className="flex flex-col">
              <div className="flex items-center">
                <User size={14} className="mr-2 text-blue-600" />
                <span className="font-medium">{payment.customer_name || `Customer ${payment.customer_id}`}</span>
              </div>
              {payment.customer_email && (
                <span className="text-xs text-gray-500 ml-6">{payment.customer_email}</span>
              )}
              {payment.customer_address && (
                <span className="text-xs text-gray-500 ml-6">{payment.customer_address}</span>
              )}
            </div>
          );
        },
        size: 200,
      }),
      columnHelper.accessor('reference_info', {
        header: 'Reference',
        cell: (info) => {
          const payment = info.row.original;
          const icon = payment.payment_type === 'sales' ? ShoppingCart : Wrench;
          const color = payment.payment_type === 'sales' ? 'text-purple-600' : 'text-orange-600';
          
          return (
            <div className="flex items-center">
              {React.createElement(icon, { size: 14, className: `mr-2 ${color}` })}
              <span className="font-medium text-gray-700">{info.getValue()}</span>
            </div>
          );
        },
        size: 200,
      }),
      columnHelper.accessor('amount', {
        header: 'Amount',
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
      columnHelper.accessor('payment_method', {
        header: 'Method',
        cell: (info) => getPaymentMethodBadge(info.getValue()),
        size: 140,
      }),
      columnHelper.accessor('invoice_number', {
        header: 'Invoice',
        cell: (info) => (
          <span className="font-mono text-sm text-gray-600">
            {info.getValue()}
          </span>
        ),
        size: 140,
      }),
      columnHelper.accessor('paid_at', {
        header: 'Paid Date',
        cell: (info) => (
          <div className="flex items-center">
            <Calendar size={14} className="mr-2 text-gray-600" />
            <span className="text-sm text-gray-600">
              {new Date(info.getValue()).toLocaleDateString()}
            </span>
          </div>
        ),
        size: 140,
      }),
    ],
    [customers]
  );

  const fetchPayments = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const params = {
        page: pagination.pageIndex + 1,
        size: pagination.pageSize,
        ...Object.fromEntries(
          Object.entries(filters).filter(([_, value]) => value !== undefined && value !== '')
        ),
      };

      // Use different endpoints based on user role
      const endpoint = isCustomer ? '/api/sales-inventory/my-payments' : '/api/sales-inventory/payments';
      const response = await apiGet(endpoint, params);
      
      if (response.items) {
        setPayments(response.items);
        setTotalRecords(response.total);
      } else {
        setError('Failed to fetch payments');
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to fetch payments');
    } finally {
      setLoading(false);
    }
  };

  const fetchCustomers = async () => {
    try {
      // Only fetch customers if user is admin
      if (isAdmin) {
        const response = await apiGet('/api/sales-inventory/customers');
        if (response) {
          setCustomers(response);
        }
      }
    } catch (err) {
      console.error('Failed to fetch customers:', err);
    }
  };

  const fetchUserCustomer = useCallback(async () => {
    try {
      if (isCustomer && currentUser?.id && !userCustomer) {
        // Fetch the current user's customer profile
        const response = await apiGet('/api/my-profile');
        if (response) {
          setUserCustomer(response);
        }
      }
    } catch (err) {
      console.error('Failed to fetch user customer:', err);
    }
  }, [isCustomer, currentUser?.id, userCustomer]);

  const fetchRepairRequests = async () => {
    try {
      const response = await apiGet('/api/repair/requests');
      if (response.items) {
        setRepairRequests(response.items);
      }
    } catch (err) {
      console.error('Failed to fetch repair requests:', err);
    }
  };

  const fetchSales = async () => {
    try {
      const response = await apiGet('/api/sales-inventory/sales');
      if (response.items) {
        setSales(response.items);
      }
    } catch (err) {
      console.error('Failed to fetch sales:', err);
    }
  };

  useEffect(() => {
    fetchCustomers();
    fetchRepairRequests();
    fetchSales();
  }, [isAdmin]);

  useEffect(() => {
    if (isCustomer && currentUser?.id) {
      fetchUserCustomer();
    }
  }, [isCustomer, currentUser?.id]);

  useEffect(() => {
    fetchPayments();
  }, [pagination, filters]);

  const handleAddPayment = () => {
    reset();
    setShowModal(true);
    setModalError(null);
    setModalSuccess(false);
  };

  const closeModal = () => {
    setShowModal(false);
    setModalError(null);
    setModalSuccess(false);
    reset();
    clearErrors();
  };

  const onSubmit = async (data) => {
    try {
      setModalLoading(true);
      setModalError(null);

      const payload = {
        customer_id: data.customer_id,
        amount: parseFloat(data.amount),
        payment_method: data.payment_method,
      };

      // Add the appropriate ID based on payment type
      if (data.payment_type === 'sales') {
        payload.sale_id = data.reference_id;
      } else {
        payload.repair_id = data.reference_id;
      }

      // Use the appropriate API endpoint
      const endpoint = data.payment_type === 'sales' 
        ? '/api/sales-inventory/payments' 
        : '/api/repair/payments';

      await apiPost(endpoint, payload);

      setModalSuccess(true);
      setTimeout(() => {
        closeModal();
        fetchPayments();
      }, 1500);
    } catch (err) {
      setModalError(err.response?.data?.detail || 'Failed to create payment');
    } finally {
      setModalLoading(false);
    }
  };

  const handleRefresh = () => {
    fetchPayments();
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({
      ...prev,
      [key]: value === '' ? undefined : value
    }));
    setPagination(prev => ({ ...prev, pageIndex: 0 }));
  };

  const clearFilters = () => {
    setFilters({
      payment_type: '',
      payment_method: '',
      start_date: '',
      end_date: '',
    });
    setPagination(prev => ({ ...prev, pageIndex: 0 }));
  };

  const table = useReactTable({
    data: payments,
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
    pageCount: Math.ceil(totalRecords / pagination.pageSize),
    manualPagination: true,
  });

  if (loading && payments.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 flex items-center">
                <CreditCard className="mr-3 text-blue-600" />
                {isCustomer ? 'My Payment History' : 'All Payments'}
              </h1>
              <p className="mt-2 text-gray-600">
                {isCustomer 
                  ? 'View your payment history for sales and repairs' 
                  : 'View and manage all payments from sales and repairs'
                }
              </p>
            </div>
            {/* Only show Add Payment button for admin users */}
            {isAdmin && (
              <button
                onClick={handleAddPayment}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center transition-colors duration-200"
              >
                <Plus size={20} className="mr-2" />
                Add Payment
              </button>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-gray-900 flex items-center">
              <Filter size={20} className="mr-2 text-blue-600" />
              Filters
            </h3>
            <button
              onClick={clearFilters}
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              Clear All
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {/* Only show customer filter for admin users */}
            {isAdmin && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Customer</label>
                <select
                  value={filters.customer_id}
                  onChange={(e) => handleFilterChange('customer_id', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">All Customers</option>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Payment Type</label>
              <select
                value={filters.payment_type}
                onChange={(e) => handleFilterChange('payment_type', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">All Types</option>
                <option value="sales">Sales</option>
                <option value="repair">Repair</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Payment Method</label>
              <select
                value={filters.payment_method}
                onChange={(e) => handleFilterChange('payment_method', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">All Methods</option>
                <option value="cash">Cash on Delivery</option>
                <option value="online">Online Payment</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Start Date</label>
              <input
                type="date"
                value={filters.start_date}
                onChange={(e) => handleFilterChange('start_date', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">End Date</label>
              <input
                type="date"
                value={filters.end_date}
                onChange={(e) => handleFilterChange('end_date', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div className="flex items-end">
              <button
                onClick={handleRefresh}
                className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg flex items-center justify-center transition-colors duration-200"
              >
                <RefreshCw size={16} className="mr-2" />
                Refresh
              </button>
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6">
            {error}
          </div>
        )}

        {/* Table */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <th
                        key={header.id}
                        className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                        style={{ width: header.getSize() }}
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="hover:bg-gray-50">
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-6 py-4 whitespace-nowrap">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
            <div className="flex-1 flex justify-between sm:hidden">
              <button
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
                className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
              >
                Previous
              </button>
              <button
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
                className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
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
                <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                  <button
                    onClick={() => table.previousPage()}
                    disabled={!table.getCanPreviousPage()}
                    className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => table.nextPage()}
                    disabled={!table.getCanNextPage()}
                    className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50"
                  >
                    Next
                  </button>
                </nav>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add Payment Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-gray-900">
                  Add Payment
                </h3>
                <button
                  onClick={closeModal}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X size={20} />
                </button>
              </div>

              {modalError && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg">
                  {modalError}
                </div>
              )}

              {modalSuccess && (
                <div className="mb-4 p-3 bg-green-50 border border-green-200 text-green-700 rounded-lg">
                  Payment created successfully!
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Customer *
                  </label>
                  <select
                    {...register('customer_id')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Select Customer</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.name} - {customer.email}
                      </option>
                    ))}
                  </select>
                  {errors.customer_id && (
                    <p className="mt-1 text-sm text-red-600">{errors.customer_id.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Payment Type *
                  </label>
                  <select
                    {...register('payment_type')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Select Type</option>
                    <option value="sales">Sales</option>
                    <option value="repair">Repair</option>
                  </select>
                  {errors.payment_type && (
                    <p className="mt-1 text-sm text-red-600">{errors.payment_type.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Reference *
                  </label>
                  <select
                    {...register('reference_id')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Select Reference</option>
                    {watch('payment_type') === 'sales' && sales.map((sale) => (
                      <option key={sale.id} value={sale.id}>
                        Sale #{sale.id} - Rs {parseFloat(sale.total_price).toFixed(2)}
                      </option>
                    ))}
                    {watch('payment_type') === 'repair' && repairRequests.map((repair) => (
                      <option key={repair.id} value={repair.id}>
                        Repair #{repair.id} - {repair.phone_brand} {repair.phone_model}
                      </option>
                    ))}
                  </select>
                  {errors.reference_id && (
                    <p className="mt-1 text-sm text-red-600">{errors.reference_id.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Amount *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    {...register('amount')}
                    placeholder="0.00"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  {errors.amount && (
                    <p className="mt-1 text-sm text-red-600">{errors.amount.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Payment Method *
                  </label>
                  <select
                    {...register('payment_method')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Select Method</option>
                    <option value="cash">Cash on Delivery</option>
                    <option value="online">Online Payment</option>
                  </select>
                  {errors.payment_method && (
                    <p className="mt-1 text-sm text-red-600">{errors.payment_method.message}</p>
                  )}
                </div>

                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="px-4 py-2 text-gray-700 bg-gray-200 rounded-lg hover:bg-gray-300 transition-colors duration-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={modalLoading}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors duration-200 disabled:opacity-50"
                  >
                    {modalLoading ? 'Creating...' : 'Create Payment'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AllPayments; 