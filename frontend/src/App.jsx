import { Component, Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import NavBar from './components/NavBar';
import ProtectedRoute from './components/ProtectedRoute';
import { AppointmentCardSkeleton, Skeleton } from './components/Skeleton';
import BookAppointmentPage from './pages/BookAppointmentPage';
import LoginPage from './pages/LoginPage';
import MyAppointmentsPage from './pages/MyAppointmentsPage';

const DoctorPanel = lazy(() => import('./pages/DoctorPanel'));

class LazyErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="page">
          <p className="error" role="alert">
            Unable to load Doctor Panel. Please refresh the page and try again.
          </p>
        </main>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <>
      <NavBar />
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route
          path="/book"
          element={
            <ProtectedRoute disallowRole="doctor">
              <BookAppointmentPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-appointments"
          element={
            <ProtectedRoute disallowRole="doctor">
              <MyAppointmentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor"
          element={
            <ProtectedRoute requiredRole="doctor">
              <LazyErrorBoundary>
                <Suspense
                  fallback={
                    <main className="page" aria-label="Loading doctor tools">
                      <Skeleton width="35%" height={28} />
                      <Skeleton width="60%" height={14} style={{ marginTop: 10 }} />
                      <div className="cards" style={{ marginTop: 24 }}>
                        {[0, 1, 2].map((n) => (
                          <AppointmentCardSkeleton key={n} />
                        ))}
                      </div>
                    </main>
                  }
                >
                  <DoctorPanel />
                </Suspense>
              </LazyErrorBoundary>
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
