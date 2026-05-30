import React, { Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from '../components/Layout/MainLayout';
import Loader from '../components/Loader';
import { authService } from '../services/authService';
import Reports from '../pages/Reports';

// Lazy load components
const Home = React.lazy(() => import('../pages/Home'));
const Dashboard = React.lazy(() => import('../pages/Dashboard'));
const Products = React.lazy(() => import('../pages/Products'));
const Inventory = React.lazy(() => import('../pages/Inventory'));
const Sales = React.lazy(() => import('../pages/Sales'));
const MySales = React.lazy(() => import('../pages/MySales'));
const Orders = React.lazy(() => import('../pages/Orders'));
const MyOrders = React.lazy(() => import('../pages/MyOrders'));
const RepairRequests = React.lazy(() => import('../pages/RepairRequests'));
const AllPayments = React.lazy(() => import('../pages/RepairPayments'));
const Configuration = React.lazy(() => import('../pages/Configuration'));
const User = React.lazy(() => import('../pages/User'));
const UserList = React.lazy(() => import('../pages/User'));
const Login = React.lazy(() => import('../components/Auth/Login'));
const Register = React.lazy(() => import('../components/Auth/Register'));

// Protected Route Component
const ProtectedRoute = ({ children }) => {
  const isAuthenticated = authService.isAuthenticated();
  return isAuthenticated ? children : <Navigate to="/login" replace />;
};

// Public Route Component (redirect to dashboard if already logged in)
const PublicRoute = ({ children }) => {
  const isAuthenticated = authService.isAuthenticated();
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : children;
};

const AppRoutes = () => {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/login" element={
        <PublicRoute>
          <Suspense fallback={<Loader />}>
            <Login />
          </Suspense>
        </PublicRoute>
      } />
      <Route path="/register" element={
        <PublicRoute>
          <Suspense fallback={<Loader />}>
            <Register />
          </Suspense>
        </PublicRoute>
      } />
      
      {/* Protected Routes */}
      <Route path="/" element={<MainLayout />}>
        <Route index element={<Navigate to="/home" replace />} />
        <Route path="home" element={
          <Suspense fallback={<Loader />}>
            <Home />
          </Suspense>
        } />
        <Route path="dashboard" element={
          <Suspense fallback={<Loader />}>
            <Dashboard />
          </Suspense>
        } />
        <Route path="products" element={
          <Suspense fallback={<Loader />}>
            <Products />
          </Suspense>
        } />
        <Route path="inventory" element={
          <Suspense fallback={<Loader />}>
            <Inventory />
          </Suspense>
        } />
        <Route path="sales" element={
          <Suspense fallback={<Loader />}>
            <Sales />
          </Suspense>
        } />
        <Route path="my-sales" element={
          <Suspense fallback={<Loader />}>
            <MySales />
          </Suspense>
        } />
        <Route path="orders" element={
          <Suspense fallback={<Loader />}>
            <Orders />
          </Suspense>
        } />
        <Route path="my-orders" element={
          <Suspense fallback={<Loader />}>
            <MyOrders />
          </Suspense>
        } />
        <Route path="repair-requests" element={
          <Suspense fallback={<Loader />}>
            <RepairRequests />
          </Suspense>
        } />
        <Route path="repair-payments" element={
          <Suspense fallback={<Loader />}>
            <AllPayments />
          </Suspense>
        } />
        <Route path="configuration" element={
          <Suspense fallback={<Loader />}>
            <Configuration />
          </Suspense>
        } />
        <Route path="configuration/user" element={
          <Suspense fallback={<Loader />}>
            <UserList />
          </Suspense>
        } />
        <Route path="reports" element={
          <Suspense fallback={<Loader />}>
            <Reports />
          </Suspense>
        } />
      </Route>
      
      {/* Catch all route */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
};

export default AppRoutes; 