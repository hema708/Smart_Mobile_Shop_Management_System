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
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { apiGet, apiPost, apiPut, apiDelete } from '../constants/api';
import { Search, Edit, Trash2, Plus, RefreshCw, X, ShoppingCart, User, Calendar, IndianRupee } from 'lucide-react';

const Sales = () => {
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sorting, setSorting] = useState([]);
  const [pagination, setPagination] = useState({
    pageIndex: 0,
    pageSize: 10,
  });
  const [totalRecords, setTotalRecords] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [editingSale, setEditingSale] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState(null);
  const [modalSuccess, setModalSuccess] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  // Form validation schema
  const schema = yup.object().shape({
    customer_id: yup.number().required('Customer is required').positive('Customer is required'),
    product_id: yup.number().required('Product is required').positive('Product is required'),
    quantity: yup.number().required('Quantity is required').positive('Quantity must be positive'),
    total_price: yup.number().required('Total price is required').min(0, 'Total price must be positive'),
    status: yup.string().oneOf(['pending', 'delivered', 'cancelled'], 'Invalid status'),
  });

  const filteredData = useMemo(() => {
    if (!searchTerm) return sales;
    return sales.filter(sale => {
      const customer = customers.find(c => c.id === sale.customer_id);
      const product = products.find(p => p.id === sale.product_id);
      const customerName = customer ? customer.name.toLowerCase() : '';
      const productName = product ? product.name.toLowerCase() : '';
      const searchLower = searchTerm.toLowerCase();
      
      return (
        sale.id.toString().includes(searchLower) ||
        customerName.includes(searchLower) ||
        productName.includes(searchLower) ||
        sale.quantity.toString().includes(searchLower) ||
        sale.total_price.toString().includes(searchLower) ||
        sale.status.toLowerCase().includes(searchLower) ||
        new Date(sale.sale_date).toLocaleDateString().includes(searchLower)
      );
    });
  }, [sales, customers, products, searchTerm]);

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
      product_id: '',
      quantity: 1,
      total_price: '',
      status: 'pending',
    },
  });

  const watchProductId = watch('product_id');
  const watchQuantity = watch('quantity');

  const columnHelper = createColumnHelper();

  const columns = useMemo(
    () => [
      columnHelper.accessor('id', {
        header: 'ID',
        cell: (info) => info.getValue(),
        size: 80,
      }),
      columnHelper.accessor('customer_id', {
        header: 'Customer',
        cell: (info) => {
          const customer = customers.find(c => c.id === info.getValue());
          return (
            <div className="flex flex-col">
              <div className="flex items-center">
                <User size={14} className="mr-2 text-blue-600" />
                <span className="font-medium">{customer ? customer.name : `Customer ${info.getValue()}`}</span>
              </div>
              {customer && customer.address && (
                <span className="text-xs text-gray-500 mt-1">{customer.address}</span>
              )}
            </div>
          );
        },
        size: 200,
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
      columnHelper.accessor('status', {
        header: 'Status',
        cell: (info) => {
          const status = info.getValue();
          const statusColors = {
            pending: 'bg-yellow-100 text-yellow-800',
            delivered: 'bg-green-100 text-green-800',
            cancelled: 'bg-red-100 text-red-800'
          };
          return (
            <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColors[status] || 'bg-gray-100 text-gray-800'}`}>
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </span>
          );
        },
        size: 100,
      }),
      columnHelper.accessor('sale_date', {
        header: 'Date',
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
              onClick={() => handleEdit(info.row.original)}
              className="text-blue-600 hover:text-blue-900 p-1"
              title="Edit Sale"
            >
              <Edit size={16} />
            </button>
            <button
              onClick={() => handleDelete(info.row.original)}
              className="text-red-600 hover:text-red-900 p-1"
              title="Delete Sale"
            >
              <Trash2 size={16} />
            </button>
          </div>
        ),
        size: 100,
      }),
    ],
    [customers, products]
  );

  const fetchSales = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const params = {
        page: pagination.pageIndex + 1,
        size: pagination.pageSize,
      };

      // Add status filter if selected
      if (statusFilter) {
        params.status = statusFilter;
      }

      const response = await apiGet('/api/sales-inventory/sales', params);
      
      if (response.items) {
        setSales(response.items);
        setTotalRecords(response.total);
      } else {
        setError('Failed to fetch sales');
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to fetch sales');
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    try {
      const response = await apiGet('/api/sales-inventory/products', );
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
    fetchSales();
    fetchProducts();
    fetchCustomers();
  }, [pagination, statusFilter]);

  // Auto-calculate total price when product or quantity changes
  useEffect(() => {
    if (watchProductId && watchQuantity) {
      const product = products.find(p => p.id === parseInt(watchProductId));
      if (product) {
        const total = product.price * watchQuantity;
        setValue('total_price', total.toFixed(2));
      }
    }
  }, [watchProductId, watchQuantity, products, setValue]);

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

  const handleEdit = (sale) => {
    setEditingSale(sale);
    setModalError(null);
    setModalSuccess(false);
    // Clear form and set new values
    reset({
      customer_id: sale.customer_id,
      product_id: sale.product_id,
      quantity: sale.quantity,
      total_price: sale.total_price,
      status: sale.status,
    });
    clearErrors();
    setShowModal(true);
  };

  const handleDelete = (sale) => {
    setDeleteConfirm(sale);
  };

  const confirmDelete = async () => {
    if (!deleteConfirm) return;
    
    try {
      setLoading(true);
      await apiDelete(`/api/sales-inventory/sales/${deleteConfirm.id}`);
      setDeleteConfirm(null);
      fetchSales();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete sale');
    } finally {
      setLoading(false);
    }
  };

  const handleAddSale = () => {
    setEditingSale(null);
    setModalError(null);
    setModalSuccess(false);
    reset({
      customer_id: '',
      product_id: '',
      quantity: 1,
      total_price: '',
      status: 'pending',
    });
    clearErrors();
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingSale(null);
    setModalError(null);
    setModalSuccess(false);
    reset({
      customer_id: '',
      product_id: '',
      quantity: 1,
      total_price: '',
      status: 'pending',
    });
  };

  const onSubmit = async (data) => {
    try {
      setModalLoading(true);
      setModalError(null);

      const saleData = {
        customer_id: parseInt(data.customer_id),
        product_id: parseInt(data.product_id),
        quantity: parseInt(data.quantity),
        total_price: parseFloat(data.total_price),
        status: data.status,
      };

      if (editingSale) {
        // Update sale
        const response = await apiPut(`/api/sales-inventory/sales/${editingSale.id}`, saleData);
        if (response.id) {
          setModalSuccess(true);
          setTimeout(() => {
            closeModal();
            fetchSales();
          }, 1000);
        } else {
          setModalError('Failed to update sale');
        }
      } else {
        // Create new sale
        const response = await apiPost('/api/sales-inventory/sales', saleData);
        if (response.id) {
          setModalSuccess(true);
          setTimeout(() => {
            closeModal();
            fetchSales();
          }, 1000);
        } else {
          setModalError('Failed to create sale');
        }
      }
    } catch (err) {
      console.error('API Error:', err);
      setModalError(err.response?.data?.detail || 'An error occurred while saving the sale');
    } finally {
      setModalLoading(false);
    }
  };

  const handleRefresh = () => {
    fetchSales();
  };

 
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-800">Sales Management</h1>
          <div className="flex space-x-3">
            <button
              onClick={handleRefresh}
              className="flex items-center px-3 py-2 text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200"
              disabled={loading}
            >
              <RefreshCw size={16} className={`mr-2 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              onClick={handleAddSale}
              className="flex items-center px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
            >
              <Plus size={16} className="mr-2" />
              New Sale
            </button>
          </div>
        </div>

        {/* Search and Filter Bar */}
        <div className="mb-6 flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="Search sales by customer, product, or date..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div className="flex gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">All Status</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancelled</option>
              <option value="pending">Pending</option>
            </select>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-4 p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg">
            {error}
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                      onClick={header.column.getToggleSortingHandler()}
                      style={{ width: header.getSize() }}
                    >
                      <div className="flex items-center">
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                        {header.column.getCanSort() && (
                          <span className="ml-1">
                            {{
                              asc: '↑',
                              desc: '↓',
                            }[header.column.getIsSorted()] ?? '↕'}
                          </span>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan={columns.length} className="px-6 py-4 text-center">
                    <div className="flex items-center justify-center">
                      <RefreshCw className="animate-spin mr-2" size={20} />
                      Loading sales...
                    </div>
                  </td>
                </tr>
              ) : table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-6 py-4 text-center text-gray-500">
                    No sales found
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="hover:bg-gray-50">
                    {row.getVisibleCells().map((cell) => (
                      <td
                        key={cell.id}
                        className="px-6 py-4 whitespace-nowrap text-sm text-gray-900"
                        style={{ width: cell.column.getSize() }}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between mt-6">
          <div className="flex items-center space-x-2">
            <span className="text-sm text-gray-700">
              Showing {pagination.pageIndex * pagination.pageSize + 1} to{' '}
              {Math.min((pagination.pageIndex + 1) * pagination.pageSize, totalRecords)} of{' '}
              {totalRecords} results
            </span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              className="px-3 py-1 text-sm border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              Previous
            </button>
            <span className="text-sm text-gray-700">
              Page {table.getState().pagination.pageIndex + 1} of{' '}
              {table.getPageCount()}
            </span>
            <button
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              className="px-3 py-1 text-sm border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Sale Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center p-6 border-b">
              <h2 className="text-xl font-semibold text-gray-800">
                {editingSale ? 'Edit Sale' : 'Add New Sale'}
              </h2>
              <button
                onClick={closeModal}
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
              {modalSuccess && (
                <div className="p-3 bg-green-100 border border-green-400 text-green-700 rounded-lg text-sm">
                  {editingSale ? 'Sale updated successfully!' : 'Sale created successfully!'}
                </div>
              )}
              {modalError && (
                <div className="p-3 bg-red-100 border border-red-400 text-red-700 rounded-lg text-sm">
                  {modalError}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Customer *
                </label>
                <select
                  {...register('customer_id')}
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    errors.customer_id ? 'border-red-500' : 'border-gray-300'
                  }`}
                >
                                   <option value="">Select a customer</option>
                 {customers.map((customer) => (
                   <option key={customer.id} value={customer.id}>
                     {customer.name} ({customer.email})
                   </option>
                 ))}
                </select>
                {errors.customer_id && (
                  <p className="mt-1 text-sm text-red-600">{errors.customer_id.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Product *
                </label>
                <select
                  {...register('product_id')}
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    errors.product_id ? 'border-red-500' : 'border-gray-300'
                  }`}
                >
                  <option value="">Select a product</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} - Rs {product.price} (Stock: {product.stock_quantity})
                    </option>
                  ))}
                </select>
                {errors.product_id && (
                  <p className="mt-1 text-sm text-red-600">{errors.product_id.message}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    min="1"
                    {...register('quantity')}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                      errors.quantity ? 'border-red-500' : 'border-gray-300'
                    }`}
                    placeholder="1"
                  />
                  {errors.quantity && (
                    <p className="mt-1 text-sm text-red-600">{errors.quantity.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Total Price *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    {...register('total_price')}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                      errors.total_price ? 'border-red-500' : 'border-gray-300'
                    }`}
                    placeholder="0.00"
                    readOnly
                  />
                  {errors.total_price && (
                    <p className="mt-1 text-sm text-red-600">{errors.total_price.message}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Status *
                </label>
                <select
                  {...register('status')}
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    errors.status ? 'border-red-500' : 'border-gray-300'
                  }`}
                >
                  <option value="pending">Pending</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                {errors.status && (
                  <p className="mt-1 text-sm text-red-600">{errors.status.message}</p>
                )}
              </div>

              <div className="flex space-x-3 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                  disabled={modalLoading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50"
                  disabled={modalLoading}
                >
                  {modalLoading ? (
                    <div className="flex items-center justify-center">
                      <RefreshCw className="animate-spin mr-2" size={16} />
                      {editingSale ? 'Updating...' : 'Creating...'}
                    </div>
                  ) : (
                    editingSale ? 'Update Sale' : 'Create Sale'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4">
            <div className="p-6">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">
                Confirm Delete
              </h3>
              <p className="text-gray-600 mb-6">
                Are you sure you want to delete this sale? This action cannot be undone and will restore the product stock.
              </p>
              <div className="flex space-x-3">
                <button
                  onClick={() => setDeleteConfirm(null)}
                  className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDelete}
                  className="flex-1 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600"
                  disabled={loading}
                >
                  {loading ? (
                    <div className="flex items-center justify-center">
                      <RefreshCw className="animate-spin mr-2" size={16} />
                      Deleting...
                    </div>
                  ) : (
                    'Delete Sale'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Sales; 