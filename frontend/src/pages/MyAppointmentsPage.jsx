import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AppointmentCard from '../components/AppointmentCard';
import VideoCallModal from '../components/VideoCallModal';
import { useAuth } from '../context/AuthContext';
import { cancelAppointment, getMyAppointments, getVideoToken } from '../services/api';

const STATUS_OPTIONS = [
  'All',
  'booked',
  'checked-in',
  'in-consultation',
  'completed',
  'cancelled',
];

const VISIT_TYPE_OPTIONS = ['All', 'in-person', 'video'];

export default function MyAppointmentsPage() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [cancellingNo, setCancellingNo] = useState('');
  const [videoAppt, setVideoAppt] = useState(null);

  const [statusFilter, setStatusFilter] = useState('All');
  const [visitTypeFilter, setVisitTypeFilter] = useState('All');
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;

    async function fetchAppointments() {
      setLoading(true);
      setError('');
      try {
        const res = await getMyAppointments(token);
        const list = Array.isArray(res) ? res : res?.appointments || res?.data || [];
        if (!active) return;
        setAppointments(list);
      } catch (err) {
        if (!active) return;
        if (err.status === 401) {
          logout();
          navigate('/');
          return;
        }
        setError('Unable to load your appointments. Please try again.');
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchAppointments();

    return () => {
      active = false;
    };
  }, [token, logout, navigate, reloadTick]);

  const handleCancel = async (appointmentNo) => {
    if (cancellingNo === appointmentNo) return;
    const target = appointments.find((appt) => appt.appointmentNo === appointmentNo);
    if (!target || !target._id) return;

    setActionError('');
    setCancellingNo(appointmentNo);

    try {
      const res = await cancelAppointment(target._id, token);
      const updated = res?.appointment || res?.data || res;

      setAppointments((prev) =>
        prev.map((appt) => {
          if (appt._id !== target._id) return appt;
          const preservedDoctor =
            updated?.doctorId && typeof updated.doctorId === 'object'
              ? updated.doctorId
              : appt.doctorId;
          return {
            ...appt,
            ...updated,
            doctorId: preservedDoctor,
          };
        })
      );
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setActionError(err.message || 'Unable to cancel appointment. Please try again.');
    } finally {
      setCancellingNo('');
    }
  };

  const filteredAppointments = appointments.filter((appt) => {
    const matchesStatus = statusFilter === 'All' || appt.status === statusFilter;
    const matchesVisitType =
      visitTypeFilter === 'All' || appt.visitType === visitTypeFilter;
    return matchesStatus && matchesVisitType;
  });

  return (
    <section aria-labelledby="my-appointments-heading">
      <div className="page-header">
        <div>
          <h1 id="my-appointments-heading" className="page-title">
            My Appointments
          </h1>
          <p className="page-subtitle">
            View upcoming and past clinic bookings or filter by visit status.
          </p>
        </div>

        <Link to="/book" className="btn btn-primary">
          + Book Appointment
        </Link>
      </div>

      <div className="filter-bar" role="region" aria-label="Filter appointments">
        <div className="form-group filter-field">
          <label htmlFor="filter-status" className="form-label">
            Status
          </label>
          <select
            id="filter-status"
            className="form-control"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group filter-field">
          <label htmlFor="filter-visit-type" className="form-label">
            Visit Type
          </label>
          <select
            id="filter-visit-type"
            className="form-control"
            value={visitTypeFilter}
            onChange={(e) => setVisitTypeFilter(e.target.value)}
          >
            {VISIT_TYPE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-count" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }} aria-live="polite">
          <span>Showing {filteredAppointments.length} of {appointments.length}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setReloadTick((n) => n + 1)}
            disabled={loading}
          >
            Refresh
          </button>
        </div>
      </div>

      {actionError && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: '1rem' }}>
          {actionError}
        </div>
      )}

      {loading ? (
        <div className="loading-state" role="status">
          <div className="spinner" aria-hidden="true" />
          <p>Loading your appointments...</p>
        </div>
      ) : error ? (
        <div className="alert alert-error" role="alert" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
          <span>{error}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setReloadTick((n) => n + 1)}
          >
            Try Again
          </button>
        </div>
      ) : filteredAppointments.length === 0 ? (
        <div className="empty-state">
          <p style={{ margin: '0 0 0.75rem', fontWeight: 600, color: 'var(--ms-text)' }}>
            {appointments.length === 0
              ? "You haven't booked any appointments yet."
              : 'No appointments match the selected filters.'}
          </p>
          {appointments.length === 0 ? (
            <Link to="/book" className="btn btn-primary btn-sm">
              Book your first appointment
            </Link>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setStatusFilter('All');
                setVisitTypeFilter('All');
              }}
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="cards-grid">
          {filteredAppointments.map((appt) => (
            <AppointmentCard
              key={appt._id || appt.appointmentNo}
              appointmentNo={appt.appointmentNo}
              doctorName={appt.doctorId?.name || appt.doctorName || 'Assigned Doctor'}
              specialization={appt.doctorId?.specialization}
              date={appt.date}
              timeSlot={appt.timeSlot}
              visitType={appt.visitType}
              status={appt.status}
              fee={appt.fee}
              paymentStatus={appt.paymentStatus}
              transactionId={appt.transactionId}
              onJoinVideo={() => setVideoAppt(appt)}
              onCancel={handleCancel}
            />
          ))}
        </div>
      )}

      <VideoCallModal
        open={Boolean(videoAppt)}
        appointment={videoAppt}
        personLabel="Doctor"
        personName={videoAppt?.doctorId?.name || 'Assigned Doctor'}
        personSub={videoAppt?.doctorId?.specialization || ''}
        userName={user?.name || 'Patient'}
        onGetToken={(id) => getVideoToken(id, token)}
        onClose={() => setVideoAppt(null)}
      />
    </section>
  );
}
