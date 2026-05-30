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
import { apiGet, apiPost, apiPut, apiDelete } from '../constants/api';
import { Search, Edit, Trash2, Plus, RefreshCw, X, User, Calendar, IndianRupee, Smartphone, Wrench, Eye, MessageSquare } from 'lucide-react';
import { authService } from '../services/authService';

const RepairRequests = () => {
  // Get current user and check if they are admin or customer
  const currentUser = authService.getCurrentUser();
  const isAdmin = currentUser?.role_id === 1;
  const isCustomer = currentUser?.role_id === 2; // Assuming role_id 2 is for customers

  const [repairRequests, setRepairRequests] = useState([]);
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
  const [showModal, setShowModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [editingRepair, setEditingRepair] = useState(null);
  const [viewingRepair, setViewingRepair] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState(null);
  const [modalSuccess, setModalSuccess] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [activeTab, setActiveTab] = useState('requests'); // 'requests' or 'updates'
  const [filters, setFilters] = useState({
    status: '',
    phone_brand: '',
    phone_model: '',
  });
  const user = localStorage.getItem("user_data")
  // State to store customer data for logged-in user
  const [userCustomer, setUserCustomer] = useState(null);

  // Form validation schemas
  const repairSchema = yup.object().shape({
    customer_id: yup.number().nullable().transform((v, o) => (o === '' || o === undefined ? null : v)),
    phone_brand: yup.string().required('Phone brand is required').min(1, 'Phone brand is required'),
    phone_model: yup.string().required('Phone model is required').min(1, 'Phone model is required'),
    issue_description: yup.string().required('Issue description is required').min(1, 'Issue description is required'),
    estimated_cost: yup.number().min(0, 'Estimated cost must be positive').nullable(),
  });

  const updateSchema = yup.object().shape({
    repair_id: yup.number().required('Repair request is required').positive('Repair request is required'),
    status: yup.string().required('Status is required'),
    update_note: yup.string().required('Update note is required').min(1, 'Update note is required'),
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
    resolver: yupResolver(repairSchema),
    defaultValues: {
      customer_id: '',
      phone_brand: '',
      phone_model: '',
      issue_description: '',
      estimated_cost: '',
    },
  });

  const {
    register: registerUpdate,
    handleSubmit: handleSubmitUpdate,
    reset: resetUpdate,
    setValue: setValueUpdate,
    formState: { errors: errorsUpdate },
    clearErrors: clearErrorsUpdate,
  } = useForm({
    resolver: yupResolver(updateSchema),
    defaultValues: {
      repair_id: '',
      status: '',
      update_note: '',
    },
  });

  const columnHelper = createColumnHelper();

  const getStatusBadge = (status) => {
    const statusConfig = {
      'Pending': 'bg-yellow-100 text-yellow-800 border-yellow-200',
      'In Progress': 'bg-blue-100 text-blue-800 border-blue-200',
      'Completed': 'bg-green-100 text-green-800 border-green-200',
    };
    
    return (
      <span className={`px-2 py-1 text-xs font-medium rounded-full border ${statusConfig[status] || 'bg-gray-100 text-gray-800 border-gray-200'}`}>
        {status}
      </span>
    );
  };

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
          const { customer_name, customer_email, customer_address } = info.row.original;
          return (
            <div className="flex flex-col">
              <span className="font-medium">{customer_name || `Customer ${info.getValue()}`}</span>
              {customer_email && (
                <span className="text-xs text-gray-500">{customer_email}</span>
              )}
              {customer_address && (
                <span className="text-xs text-gray-400">{customer_address}</span>
              )}
            </div>
          );
        },
        size: 200,
      }),
      columnHelper.accessor('phone_brand', {
        header: 'Brand',
        cell: (info) => (
          <div className="flex items-center">
            <Smartphone size={14} className="mr-2 text-purple-600" />
            <span className="font-medium">{info.getValue()}</span>
          </div>
        ),
        size: 120,
      }),
      columnHelper.accessor('phone_model', {
        header: 'Model',
        cell: (info) => (
          <span className="font-medium text-gray-700">{info.getValue()}</span>
        ),
        size: 120,
      }),
      columnHelper.accessor('issue_description', {
        header: 'Issue',
        cell: (info) => (
          <div className="max-w-xs truncate" title={info.getValue()}>
            <span className="text-sm text-gray-600">{info.getValue()}</span>
          </div>
        ),
        size: 200,
      }),
      columnHelper.accessor('estimated_cost', {
        header: 'Est. Cost',
        cell: (info) => (
          <div className="flex items-center">
            <IndianRupee size={14} className="text-green-600" />
            <span className="font-medium text-green-600">
              {info.getValue() ? parseFloat(info.getValue()).toFixed(2) : 'N/A'}
            </span>
          </div>
        ),
        size: 120,
      }),
      columnHelper.accessor('status', {
        header: 'Status',
        cell: (info) => getStatusBadge(info.getValue()),
        size: 120,
      }),
      columnHelper.accessor('request_date', {
        header: 'Request Date',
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
      columnHelper.display({
        id: 'actions',
        header: 'Actions',
        cell: (info) => (
          <div className="flex space-x-2">
            <button
              onClick={() => handleView(info.row.original)}
              className="text-green-600 hover:text-green-900 p-1"
              title="View Details"
            >
              <Eye size={16} />
            </button>
            {/* Only show edit and delete buttons for admin users */}
            {isAdmin && (
              <>
                <button
                  onClick={() => handleEdit(info.row.original)}
                  className="text-blue-600 hover:text-blue-900 p-1"
                  title="Edit Repair Request"
                >
                  <Edit size={16} />
                </button>
                <button
                  onClick={() => handleDelete(info.row.original)}
                  className="text-red-600 hover:text-red-900 p-1"
                  title="Delete Repair Request"
                >
                  <Trash2 size={16} />
                </button>
              </>
            )}
          </div>
        ),
        size: 120,
      }),
    ],
    [customers, isAdmin]
  );

  const fetchRepairRequests = async () => {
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
      const endpoint = isCustomer ? '/api/repair/my-requests' : '/api/repair/requests';
      const response = await apiGet(endpoint, params);
      
      if (response.items) {
        setRepairRequests(response.items);
        setTotalRecords(response.total);
      } else {
        setError('Failed to fetch repair requests');
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to fetch repair requests');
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

  useEffect(() => {
    fetchCustomers();
  }, [isAdmin]);

  useEffect(() => {
    if (isCustomer && currentUser?.id) {
      fetchUserCustomer();
    }
  }, [isCustomer, currentUser?.id]);

  
  
  useEffect(() => {
    fetchRepairRequests();
  }, [pagination, filters]);

  const handleView = (repair) => {
    setViewingRepair(repair);
    setShowViewModal(true);
  };

  const handleEdit = (repair) => {
    // Only allow editing if user is admin
    if (!isAdmin) {
      return;
    }
    
    setEditingRepair(repair);
    setValue('customer_id', repair.customer_id);
    setValue('phone_brand', repair.phone_brand);
    setValue('phone_model', repair.phone_model);
    setValue('issue_description', repair.issue_description);
    setValue('estimated_cost', repair.estimated_cost || '');
    setShowModal(true);
    setModalError(null);
    setModalSuccess(false);
  };

  const handleDelete = (repair) => {
    // Only allow deletion if user is admin
    if (!isAdmin) {
      return;
    }
    
    setDeleteConfirm(repair);
  };

  const confirmDelete = async () => {
    if (!deleteConfirm) return;
    
    try {
      await apiDelete(`/api/repair/requests/${deleteConfirm.id}`);
      setModalSuccess(true);
      setTimeout(() => {
        setDeleteConfirm(null);
        setModalSuccess(false);
        fetchRepairRequests();
      }, 1500);
    } catch (err) {
      setModalError(err.response?.data?.detail || 'Failed to delete repair request');
    }
  };

  const handleAddRepair = () => {
    setEditingRepair(null);
    reset();
    
    // If customer is adding repair, pre-fill their customer_id
    if (isCustomer && userCustomer) {
    
      setValue('customer_id', );
    }
    console.log(userCustomer);
    
    setShowModal(true);
    setModalError(null);
    setModalSuccess(false);
  };

  const handleAddUpdate = () => {
    resetUpdate();
    setShowUpdateModal(true);
    setModalError(null);
    setModalSuccess(false);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingRepair(null);
    setModalError(null);
    setModalSuccess(false);
    reset();
    clearErrors();
  };

  const closeViewModal = () => {
    setShowViewModal(false);
    setViewingRepair(null);
  };

  const closeUpdateModal = () => {
    setShowUpdateModal(false);
    setModalError(null);
    setModalSuccess(false);
    resetUpdate();
    clearErrorsUpdate();
  };

  const onSubmit = async (data) => {
    try {
      setModalLoading(true);
      setModalError(null);

      const payload = {
        ...data,
        estimated_cost: data.estimated_cost ? parseFloat(data.estimated_cost) : null,
      };

      // For customers, let backend resolve customer automatically
      if (!isAdmin) {
        delete payload.customer_id;
      }

      if (editingRepair) {
        await apiPut(`/api/repair/requests/${editingRepair.id}`, payload);
      } else {
        await apiPost('/api/repair/requests', payload);
      }

      setModalSuccess(true);
      setTimeout(() => {
        closeModal();
        fetchRepairRequests();
      }, 1500);
    } catch (err) {
      setModalError(err.response?.data?.detail || 'Failed to save repair request');
    } finally {
      setModalLoading(false);
    }
  };

  const onSubmitUpdate = async (data) => {
    try {
      setModalLoading(true);
      setModalError(null);

      await apiPost('/api/repair/updates', data);

      setModalSuccess(true);
      setTimeout(() => {
        closeUpdateModal();
        fetchRepairRequests();
      }, 1500);
    } catch (err) {
      setModalError(err.response?.data?.detail || 'Failed to create update');
    } finally {
      setModalLoading(false);
    }
  };

  const handleRefresh = () => {
    fetchRepairRequests();
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({
      ...prev,
      [key]: value === '' ? undefined : value
    }));
    setPagination(prev => ({ ...prev, pageIndex: 0 }));
  };

  const filteredRepairRequests = useMemo(() => {
    if (!searchTerm.trim()) return repairRequests;
    const term = searchTerm.toLowerCase();
    return repairRequests.filter((r) =>
      (r.customer_name && r.customer_name.toLowerCase().includes(term)) ||
      (r.customer_email && r.customer_email.toLowerCase().includes(term)) ||
      (r.customer_address && r.customer_address.toLowerCase().includes(term)) ||
      (r.phone_brand && r.phone_brand.toLowerCase().includes(term)) ||
      (r.phone_model && r.phone_model.toLowerCase().includes(term)) ||
      (r.issue_description && r.issue_description.toLowerCase().includes(term)) ||
      (r.status && r.status.toLowerCase().includes(term))
    );
  }, [repairRequests, searchTerm]);

  const table = useReactTable({
    data: filteredRepairRequests, // <-- use filtered data here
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
    pageCount: Math.ceil(filteredRepairRequests.length / pagination.pageSize), // <-- update page count
    manualPagination: true,
  });

  if (loading && repairRequests.length === 0) {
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
                <Wrench className="mr-3 text-blue-600" />
                {isCustomer ? 'My Repair Requests' : 'Repair Management'}
              </h1>
              <p className="mt-2 text-gray-600">
                {isCustomer 
                  ? 'View and manage your phone repair requests' 
                  : 'Manage phone repair requests and track their status'
                }
              </p>
            </div>
            <div className="flex space-x-3">
              {/* Only show Add Update button for admin users */}
              {isAdmin && (
                <button
                  onClick={handleAddUpdate}
                  className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center transition-colors duration-200"
                >
                  <MessageSquare size={20} className="mr-2" />
                  Add Update
                </button>
              )}
              <button
                onClick={handleAddRepair}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center transition-colors duration-200"
              >
                <Plus size={20} className="mr-2" />
                {isCustomer ? 'Request Repair' : 'Add Repair Request'}
              </button>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Search</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="text"
                  placeholder="Search repair requests..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
              <select
                value={filters.status}
                onChange={(e) => handleFilterChange('status', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">All Status</option>
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Brand</label>
              <input
                type="text"
                placeholder="Filter by brand..."
                value={filters.phone_brand}
                onChange={(e) => handleFilterChange('phone_brand', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Model</label>
              <input
                type="text"
                placeholder="Filter by model..."
                value={filters.phone_model}
                onChange={(e) => handleFilterChange('phone_model', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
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

      {/* Add/Edit Repair Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-gray-900">
                  {editingRepair ? 'Edit Repair Request' : 'Add Repair Request'}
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
                  {editingRepair ? 'Repair request updated successfully!' : 'Repair request created successfully!'}
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                {/* Only show customer selection for admin users */}
                {isAdmin ? (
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
                ) : (
                  /* For customers, show their name as read-only */
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Customer
                    </label>
                    <input
                      type="text"
                      value={userCustomer?.name || currentUser?.username || 'Current User'}
                      disabled
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-600"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Phone Brand *
                  </label>
                  <input
                    type="text"
                    {...register('phone_brand')}
                    placeholder="e.g., Samsung, iPhone"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  {errors.phone_brand && (
                    <p className="mt-1 text-sm text-red-600">{errors.phone_brand.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Phone Model *
                  </label>
                  <input
                    type="text"
                    {...register('phone_model')}
                    placeholder="e.g., Galaxy S21, iPhone 13"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  {errors.phone_model && (
                    <p className="mt-1 text-sm text-red-600">{errors.phone_model.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Issue Description *
                  </label>
                  <textarea
                    {...register('issue_description')}
                    rows={3}
                    placeholder="Describe the issue..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  {errors.issue_description && (
                    <p className="mt-1 text-sm text-red-600">{errors.issue_description.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Estimated Cost
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    {...register('estimated_cost')}
                    placeholder="0.00"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  {errors.estimated_cost && (
                    <p className="mt-1 text-sm text-red-600">{errors.estimated_cost.message}</p>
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
                    {modalLoading ? 'Saving...' : (editingRepair ? 'Update' : 'Create')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* View Repair Details Modal */}
      {showViewModal && viewingRepair && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-2xl shadow-lg rounded-md bg-white max-w-4xl">
            <div className="mt-3">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-gray-900">
                  Repair Request Details - #{viewingRepair.id}
                </h3>
                <button
                  onClick={closeViewModal}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Basic Information */}
                <div>
                  <h4 className="text-md font-semibold text-gray-800 mb-3">Basic Information</h4>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-600">Customer</label>
                      <p className="text-sm text-gray-900">
                        {customers.find(c => c.id === viewingRepair.customer_id)?.name || `Customer ${viewingRepair.customer_id}`}
                      </p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-600">Phone Brand</label>
                      <p className="text-sm text-gray-900">{viewingRepair.phone_brand}</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-600">Phone Model</label>
                      <p className="text-sm text-gray-900">{viewingRepair.phone_model}</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-600">Status</label>
                      <div className="mt-1">{getStatusBadge(viewingRepair.status)}</div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-600">Estimated Cost</label>
                      <p className="text-sm text-gray-900">
                        {viewingRepair.estimated_cost ? `Rs ${parseFloat(viewingRepair.estimated_cost).toFixed(2)}` : 'Not specified'}
                      </p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-600">Request Date</label>
                      <p className="text-sm text-gray-900">
                        {new Date(viewingRepair.request_date).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Issue Description */}
                <div>
                  <h4 className="text-md font-semibold text-gray-800 mb-3">Issue Description</h4>
                  <div className="bg-gray-50 p-3 rounded-lg">
                    <p className="text-sm text-gray-700">{viewingRepair.issue_description}</p>
                  </div>
                </div>
              </div>

              {/* Updates Section */}
              {viewingRepair.updates && viewingRepair.updates.length > 0 && (
                <div className="mt-6">
                  <h4 className="text-md font-semibold text-gray-800 mb-3">Status Updates</h4>
                  <div className="space-y-3 max-h-64 overflow-y-auto">
                    {viewingRepair.updates.map((update, index) => (
                      <div key={index} className="bg-gray-50 p-3 rounded-lg border-l-4 border-blue-500">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium text-gray-900">{getStatusBadge(update.status)}</span>
                          <span className="text-xs text-gray-500">
                            {new Date(update.updated_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-sm text-gray-700">{update.update_note}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end space-x-3 pt-6">
                <button
                  onClick={closeViewModal}
                  className="px-4 py-2 text-gray-700 bg-gray-200 rounded-lg hover:bg-gray-300 transition-colors duration-200"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Update Modal */}
      {showUpdateModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-gray-900">
                  Add Repair Update
                </h3>
                <button
                  onClick={closeUpdateModal}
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
                  Update created successfully!
                </div>
              )}

              <form onSubmit={handleSubmitUpdate(onSubmitUpdate)} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Repair Request *
                  </label>
                  <select
                    {...registerUpdate('repair_id')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Select Repair Request</option>
                    {repairRequests.map((repair) => (
                      <option key={repair.id} value={repair.id}>
                        #{repair.id} - {repair.phone_brand} {repair.phone_model} ({repair.status})
                      </option>
                    ))}
                  </select>
                  {errorsUpdate.repair_id && (
                    <p className="mt-1 text-sm text-red-600">{errorsUpdate.repair_id.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Status *
                  </label>
                  <select
                    {...registerUpdate('status')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Select Status</option>
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                  {errorsUpdate.status && (
                    <p className="mt-1 text-sm text-red-600">{errorsUpdate.status.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Update Note *
                  </label>
                  <textarea
                    {...registerUpdate('update_note')}
                    rows={4}
                    placeholder="Describe the update..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  {errorsUpdate.update_note && (
                    <p className="mt-1 text-sm text-red-600">{errorsUpdate.update_note.message}</p>
                  )}
                </div>

                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={closeUpdateModal}
                    className="px-4 py-2 text-gray-700 bg-gray-200 rounded-lg hover:bg-gray-300 transition-colors duration-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={modalLoading}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors duration-200 disabled:opacity-50"
                  >
                    {modalLoading ? 'Creating...' : 'Create Update'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Confirm Delete</h3>
              <p className="text-gray-600 mb-6">
                Are you sure you want to delete this repair request? This action cannot be undone.
              </p>
              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => setDeleteConfirm(null)}
                  className="px-4 py-2 text-gray-700 bg-gray-200 rounded-lg hover:bg-gray-300 transition-colors duration-200"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDelete}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors duration-200"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RepairRequests;