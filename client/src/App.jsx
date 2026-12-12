import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import PublicLayout from './components/layout/PublicLayout';
import ProtectedRoute from './components/layout/ProtectedRoute';
import AdminRoute from './components/layout/AdminRoute';
import AdminLayout from './components/layout/AdminLayout';
import ScrollToTop from './components/layout/ScrollToTop';
import Home from './pages/Home';
import Rooms from './pages/Rooms';
import RoomDetail from './pages/RoomDetail';
import Login from './pages/Login';
import Register from './pages/Register';
import BookingDetail from './pages/BookingDetail';
import MyBookings from './pages/MyBookings';
import NotFound from './pages/NotFound';

const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'));
const AdminRooms = lazy(() => import('./pages/admin/Rooms'));
const AdminBookings = lazy(() => import('./pages/admin/Bookings'));

function AdminFallback() {
  return (
    <div className="space-y-5">
      <div className="h-8 w-40 animate-pulse rounded-md bg-line/70" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-[116px] animate-pulse rounded-2xl bg-line/70"
          />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-2xl bg-line/70" />
    </div>
  );
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: '#1F2421',
            color: '#FAF8F5',
            fontSize: '13px',
            borderRadius: '12px',
            padding: '10px 14px',
            boxShadow: '0 12px 40px rgba(31, 36, 33, 0.22)',
          },
          success: {
            iconTheme: { primary: '#EAF1EC', secondary: '#1F4E3D' },
          },
          error: {
            iconTheme: { primary: '#F7E7E5', secondary: '#B3453D' },
          },
        }}
      />

      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="rooms" element={<Rooms />} />
          <Route path="rooms/:id" element={<RoomDetail />} />
          <Route
            path="bookings"
            element={
              <ProtectedRoute>
                <MyBookings />
              </ProtectedRoute>
            }
          />
          <Route
            path="bookings/:id"
            element={
              <ProtectedRoute>
                <BookingDetail />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }
        >
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route
            path="dashboard"
            element={
              <Suspense fallback={<AdminFallback />}>
                <AdminDashboard />
              </Suspense>
            }
          />
          <Route
            path="rooms"
            element={
              <Suspense fallback={<AdminFallback />}>
                <AdminRooms />
              </Suspense>
            }
          />
          <Route
            path="bookings"
            element={
              <Suspense fallback={<AdminFallback />}>
                <AdminBookings />
              </Suspense>
            }
          />
          <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
        </Route>
      </Routes>
    </>
  );
}
