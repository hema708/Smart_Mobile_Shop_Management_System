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
import { apiGet, apiPost, apiPut } from '../constants/api';
import { Search, Edit, Trash2, Plus, RefreshCw, X } from 'lucide-react';

const User = () => {
  const [users, setUsers] = useState([]);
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
  const [editingUser, setEditingUser] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState(null);
  const [modalSuccess, setModalSuccess] = useState(false);

  // Form validation schema
  const schema = yup.object().shape({
    username: yup.string().required('Username is required').min(3, 'Username is required').min(3, 'Username must be at least 3 characters'),
    email: yup.string().email('Invalid email format').required('Email is required'),
    phone_number: yup
    .string()
    .required('Phone number is required')
    .matches(/^[0-9]+$/, 'Phone number must contain only digits')
    .min(10, 'Phone number must be at least 10 digits')
    .max(15, 'Phone number must not exceed 15 digits'),
    role_id: yup.number().required('Role is required'),
    active: yup.boolean(),
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
    clearErrors,
  } = useForm({
    resolver: yupResolver(schema),
    defaultValues: {
      username: '',
      email: '',
      phone_number: '',
      password: '',
      role_id: 2,
      active: true,
    },
  });

  const columnHelper = createColumnHelper();

  const columns = useMemo(
    () => [
      columnHelper.accessor('id', {
        header: 'ID',
        cell: (info) => info.getValue(),
        size: 80,
      }),
      columnHelper.accessor('username', {
        header: 'Username',
        cell: (info) => info.getValue(),
        size: 150,
      }),
      columnHelper.accessor('email', {
        header: 'Email',
        cell: (info) => info.getValue(),
        size: 200,
      }),
      columnHelper.accessor('phone_number', {
        header: 'Phone',
        cell: (info) => info.getValue() || '-',
        size: 150,
      }),
      columnHelper.accessor('role_id', {
        header: 'Role',
        cell: (info) => {
          const roleId = info.getValue();
          return roleId === 1 ? 'Admin' : roleId === 2 ? 'Customer' : 'User';
        },
        size: 100,
      }),
      columnHelper.accessor('active', {
        header: 'Status',
        cell: (info) => (
          <span
            className={`px-2 py-1 text-xs font-medium rounded-full ${
              info.getValue()
                ? 'text-green-600 bg-green-100'
                : 'text-red-600 bg-red-100'
            }`}
          >
            {info.getValue() ? 'Active' : 'Inactive'}
          </span>
        ),
        size: 100,
      }),
      columnHelper.display({
        id: 'actions',
        header: 'Actions',
        cell: (info) => (
          <div className="flex space-x-2">
            <button
              onClick={() => handleEdit(info.row.original)}
              className="text-blue-600 hover:text-blue-900 p-1"
              title="Edit User"
            >
              <Edit size={16} />
            </button>
            <button
              onClick={() => handleDelete(info.row.original)}
              className="text-red-600 hover:text-red-900 p-1"
              title="Delete User"
            >
              <Trash2 size={16} />
            </button>
          </div>
        ),
        size: 100,
      }),
    ],
    []
  );

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const params = {
        search: searchTerm || undefined,
        sort_by: sorting.length > 0 ? sorting[0].id : 'id',
        sort_order: sorting.length > 0 ? sorting[0].desc ? 'desc' : 'asc' : 'asc',
        limit: pagination.pageSize,
        skip: pagination.pageIndex * pagination.pageSize,
      };

      const response = await apiGet('/users', params);
      
      if (response.status === 'success') {
        setUsers(response.data);
        setTotalRecords(response.total_records);
      } else {
        setError(response.details || 'Failed to fetch users');
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [searchTerm, sorting, pagination]);

  const table = useReactTable({
    data: users,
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

  const handleEdit = (user) => {
    setEditingUser(user);
    setModalError(null);
    setModalSuccess(false);
    // Clear form and set new values
    reset({
      username: user.username,
      email: user.email,
      phone_number: user.phone_number,
      password: '', // Don't pre-fill password for security
      role_id: user.role_id,
      active: user.active,
    });
    clearErrors();
    setShowModal(true);
  };

  const handleDelete = (user) => {
    // TODO: Implement delete functionality
    console.log('Delete user:', user);
  };

  const handleAddUser = () => {
    setEditingUser(null);
    setModalError(null);
    setModalSuccess(false);
    reset({
      username: '',
      email: '',
      phone_number: '',
      password: '',
      role_id: 2,
      active: true,
    });
    clearErrors();
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingUser(null);
    setModalError(null);
    setModalSuccess(false);
    reset({
      username: '',
      email: '',
      phone_number: '',
      password: '',
      role_id: 2,
      active: true,
    });
  };

  const onSubmit = async (data) => {
    try {
      setModalLoading(true);
      setModalError(null);

      // Manual password validation
      if (!editingUser && (!data.password || data.password.trim() === '')) {
        setModalError('Password is required for new users');
        setModalLoading(false);
        return;
      }

      if (data.password && data.password.trim() !== '' && data.password.length < 6) {
        setModalError('Password must be at least 6 characters');
        setModalLoading(false);
        return;
      }

      if (editingUser) {
        // Update user - only send fields that are provided
        const updateData = {};
        if (data.username) updateData.username = data.username;
        if (data.email) updateData.email = data.email;
        if (data.phone_number) updateData.phone_number = data.phone_number;
        if (data.role_id) updateData.role_id = parseInt(data.role_id);
        if (data.active !== undefined) updateData.active = data.active;
        
        const response = await apiPut(`/users/${editingUser.id}`, updateData);
        if (response.status === 'success') {
          // Show success message and close modal
          console.log('User updated successfully:', response.data);
          setModalSuccess(true);
          setTimeout(() => {
            closeModal();
            // Refresh the user list
            fetchUsers();
          }, 1000);
        } else {
          setModalError(response.details || 'Failed to update user');
        }
      } else {
        // Create new user - ensure all required fields are present
        const createData = {
          username: data.username,
          email: data.email,
          phone_number: data.phone_number,
          password: data.password,
          role_id: parseInt(data.role_id)
        };
        
        console.log('Sending create data:', createData);
        const response = await apiPost('/users', createData);
        console.log('Create user response:', response);
        // Create user returns UserOut object directly (no status field)
        if (response && response.id) {
          // Show success message and close modal
          console.log('User created successfully:', response);
          setModalSuccess(true);
          setTimeout(() => {
            closeModal();
            // Refresh the user list
            fetchUsers();
          }, 1000);
        } else {
          setModalError('Failed to create user - invalid response');
        }
      }
    } catch (err) {
      console.error('API Error:', err);
      console.error('Error response:', err.response);
      console.error('Error data:', err.response?.data);
      setModalError(err.response?.data?.detail || 'An error occurred while saving the user');
    } finally {
      setModalLoading(false);
    }
  };

  const handleRefresh = () => {
    fetchUsers();
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-800">User Management</h1>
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
              onClick={handleAddUser}
              className="flex items-center px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
            >
              <Plus size={16} className="mr-2" />
              Add User
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="Search users by username, email, or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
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
                      Loading users...
                    </div>
                  </td>
                </tr>
              ) : table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-6 py-4 text-center text-gray-500">
                    No users found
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

      {/* User Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4">
            <div className="flex justify-between items-center p-6 border-b">
              <h2 className="text-xl font-semibold text-gray-800">
                {editingUser ? 'Edit User' : 'Add New User'}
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
                  {editingUser ? 'User updated successfully!' : 'User created successfully!'}
                </div>
              )}
              {modalError && (
                <div className="p-3 bg-red-100 border border-red-400 text-red-700 rounded-lg text-sm">
                  {modalError}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Username *
                </label>
                <input
                  type="text"
                  {...register('username')}
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    errors.username ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Enter username"
                />
                {errors.username && (
                  <p className="mt-1 text-sm text-red-600">{errors.username.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  {...register('email')}
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    errors.email ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Enter email"
                />
                {errors.email && (
                  <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Phone Number *
                </label>
                <input
                  type="text"
                  {...register('phone_number')}
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    errors.phone_number ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Enter phone number"
                />
                {errors.phone_number && (
                  <p className="mt-1 text-sm text-red-600">{errors.phone_number.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Password {editingUser ? '' : '*'}
                </label>
                <input
                  type="password"
                  {...register('password')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder={editingUser ? 'Enter new password (optional)' : 'Enter password'}
                />
                {editingUser ? (
                  <p className="mt-1 text-sm text-gray-500">Leave blank to keep current password</p>
                ) : (
                  <p className="mt-1 text-sm text-gray-500">Password must be at least 6 characters</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Role *
                </label>
                <select
                  {...register('role_id')}
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    errors.role_id ? 'border-red-500' : 'border-gray-300'
                  }`}
                >
                  <option value={1}>Admin</option>
                  <option value={2}>Customer</option>
                  <option value={3}>User</option>
                </select>
                {errors.role_id && (
                  <p className="mt-1 text-sm text-red-600">{errors.role_id.message}</p>
                )}
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  {...register('active')}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label className="ml-2 block text-sm text-gray-700">
                  Active User
                </label>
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
                      {editingUser ? 'Updating...' : 'Creating...'}
                    </div>
                  ) : (
                    editingUser ? 'Update User' : 'Create User'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default User;
