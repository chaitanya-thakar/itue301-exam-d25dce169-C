import { Component, Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import NavBar from './components/NavBar';
import ProtectedRoute from './components/ProtectedRoute';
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
        <div className="alert alert-error" role="alert">
          Unable to load Doctor Panel. Please refresh the page and try again.
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <div className="app-shell">
      <NavBar />
      <main className="main-content">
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
                      <div className="loading-state" role="status">
                        <div className="spinner" aria-hidden="true" />
                        <p>Loading doctor tools…</p>
                      </div>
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
      </main>
    </div>
  );
}
