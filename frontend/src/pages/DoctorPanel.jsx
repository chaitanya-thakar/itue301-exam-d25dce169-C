import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import VideoCallModal from '../components/VideoCallModal';
import { useAuth } from '../context/AuthContext';
import {
  getDoctorAppointments,
  getVideoToken,
  toggleDoctorAvailability,
  updateAppointmentStatus,
} from '../services/api';

const WORKFLOW_STEPS = [
  'booked',
  'checked-in',
  'in-consultation',
  'completed',
];

const STATUS_FILTER_OPTIONS = [
  'All',
  'booked',
  'checked-in',
  'in-consultation',
  'completed',
  'cancelled',
];

const NEXT_STATUS_ACTION = {
  booked: { next: 'checked-in', label: 'Check In' },
  'checked-in': { next: 'in-consultation', label: 'Start Consultation' },
  'in-consultation': { next: 'completed', label: 'Complete Visit' },
};

const STATUS_COLORS = {
  booked: { backgroundColor: '#dbeafe', color: '#1d4ed8', borderColor: '#bfdbfe' },
  'checked-in': { backgroundColor: '#ccfbf1', color: '#0f766e', borderColor: '#99f6e4' },
  'in-consultation': { backgroundColor: '#ffedd5', color: '#c2410c', borderColor: '#fed7aa' },
  completed: { backgroundColor: '#dcfce7', color: '#15803d', borderColor: '#bbf7d0' },
  cancelled: { backgroundColor: '#f1f5f9', color: '#475569', borderColor: '#cbd5e1' },
};

function formatDateUTC(value) {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  const day = String(parsed.getUTCDate()).padStart(2, '0');
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const year = parsed.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

export default function DoctorPanel() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctorProfile, setDoctorProfile] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [togglingAvailability, setTogglingAvailability] = useState(false);
  const [updatingApptId, setUpdatingApptId] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [reloadTick, setReloadTick] = useState(0);
  const [videoAppt, setVideoAppt] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadDoctorData() {
      setLoading(true);
      setError('');
      try {
        const res = await getDoctorAppointments(token);
        if (!active) return;
        setDoctorProfile(res?.doctor || null);
        setAppointments(Array.isArray(res?.appointments) ? res.appointments : []);
      } catch (err) {
        if (!active) return;
        if (err.status === 401) {
          logout();
          navigate('/');
          return;
        }
        setError(err.message || 'Unable to load your appointments.');
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadDoctorData();

    return () => {
      active = false;
    };
  }, [token, logout, navigate, reloadTick]);

  const handleToggleAvailability = async () => {
    if (!doctorProfile || togglingAvailability) return;
    setTogglingAvailability(true);
    setError('');

    try {
      const res = await toggleDoctorAvailability(
        doctorProfile._id,
        !doctorProfile.isAvailable,
        token
      );
      const updated = res?.doctor || res?.data || res;
      setDoctorProfile((prev) => ({
        ...prev,
        ...updated,
        isAvailable:
          typeof updated?.isAvailable === 'boolean'
            ? updated.isAvailable
            : !prev.isAvailable,
      }));
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setError(err.message || 'Failed to update availability.');
    } finally {
      setTogglingAvailability(false);
    }
  };

  const handleAdvanceStatus = async (appointment, nextStatus) => {
    if (updatingApptId === appointment._id) return;
    setUpdatingApptId(appointment._id);
    setError('');

    try {
      const res = await updateAppointmentStatus(appointment._id, nextStatus, token);
      const updated = res?.appointment || res?.data || res;

      setAppointments((prev) =>
        prev.map((item) =>
          item._id === appointment._id
            ? {
                ...item,
                ...updated,
                patientId:
                  updated?.patientId && typeof updated.patientId === 'object'
                    ? updated.patientId
                    : item.patientId,
              }
            : item
        )
      );
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setError(err.message || 'Failed to update appointment status.');
    } finally {
      setUpdatingApptId('');
    }
  };

  const activeCount = appointments.filter(
    (a) => a.status !== 'completed' && a.status !== 'cancelled'
  ).length;
  const completedCount = appointments.filter((a) => a.status === 'completed').length;
  const filteredAppointments = appointments.filter(
    (a) => statusFilter === 'All' || a.status === statusFilter
  );

  return (
    <section aria-labelledby="doctor-panel-heading">
      <div className="page-header">
        <div>
          <h1 id="doctor-panel-heading" className="page-title">
            Doctor Panel
          </h1>
          <p className="page-subtitle">
            {doctorProfile
              ? `${doctorProfile.name} (${doctorProfile.specialization}) — Your patients and availability.`
              : `Signed in as ${user?.name || user?.email || 'Doctor'} — Consultation queue.`}
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setReloadTick((n) => n + 1)}
          disabled={loading}
        >
          {loading ? 'Refreshing...' : 'Refresh Queue'}
        </button>
      </div>

      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>
          Consultation Status Workflow
        </h2>
        <p className="page-subtitle">
          Standard clinical appointment progression pipeline:
        </p>

        <div className="workflow-steps" aria-label="Appointment status workflow">
          {WORKFLOW_STEPS.map((step, index) => (
            <span
              key={step}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem' }}
            >
              <span className="workflow-step">{step}</span>
              {index < WORKFLOW_STEPS.length - 1 && (
                <span className="workflow-arrow" aria-hidden="true">
                  →
                </span>
              )}
            </span>
          ))}
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: '1rem' }}>
          {error}
        </div>
      )}

      {doctorProfile && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>My Availability</h2>
          <div className="doctor-row" style={{ marginTop: '0.75rem' }}>
            <div className="doctor-row-info">
              <h3>{doctorProfile.name}</h3>
              <p>
                {doctorProfile.specialization} · Fee ₹{doctorProfile.consultationFee}
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span
                className={`availability-pill ${
                  doctorProfile.isAvailable ? 'available' : 'unavailable'
                }`}
              >
                {doctorProfile.isAvailable ? 'Available' : 'Unavailable'}
              </span>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={togglingAvailability}
                onClick={handleToggleAvailability}
              >
                {togglingAvailability
                  ? 'Updating...'
                  : doctorProfile.isAvailable
                    ? 'Mark Unavailable'
                    : 'Mark Available'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="page-header" style={{ marginBottom: '1rem' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>My Patients</h2>
            <p className="page-subtitle">
              Total: {appointments.length} · Active Queue: {activeCount} · Completed: {completedCount}
            </p>
          </div>

          <div className="form-group" style={{ minWidth: '180px' }}>
            <label htmlFor="doctor-status-filter" className="form-label">
              Filter Queue
            </label>
            <select
              id="doctor-status-filter"
              className="form-control"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              {STATUS_FILTER_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="loading-state" role="status">
            <div className="spinner" aria-hidden="true" />
            <p>Loading your patient queue...</p>
          </div>
        ) : filteredAppointments.length === 0 ? (
          <div className="empty-state">
            {appointments.length === 0
              ? 'No patients have booked appointments with you yet.'
              : 'No patient appointments match the selected status filter.'}
          </div>
        ) : (
          <div className="cards-grid">
            {filteredAppointments.map((appt) => {
              const statusStyle = STATUS_COLORS[appt.status] || STATUS_COLORS.cancelled;
              const action = NEXT_STATUS_ACTION[appt.status];
              const patient = appt.patientId || {};

              return (
                <article
                  key={appt._id}
                  className="appointment-card"
                  aria-label={`Patient appointment ${appt.appointmentNo}`}
                >
                  <div className="appointment-card-header">
                    <div>
                      <span className="appointment-no">{appt.appointmentNo}</span>
                      <h3 className="appointment-doctor">
                        {patient.name || 'Patient'}
                      </h3>
                      {patient.phone && (
                        <p className="page-subtitle" style={{ fontSize: '0.82rem', marginTop: '0.2rem' }}>
                          {patient.phone}
                          {patient.email ? ` · ${patient.email}` : ''}
                        </p>
                      )}
                    </div>

                    <div className="appointment-badges">
                      {appt.visitType === 'video' && <span className="video-tag">VIDEO</span>}
                      {appt.paymentStatus === 'paid' && <span className="paid-tag">PAID</span>}
                      <span className="status-badge" style={statusStyle}>
                        {appt.status}
                      </span>
                    </div>
                  </div>

                  <div className="appointment-meta">
                    <div className="meta-item">
                      <span className="meta-label">Date</span>
                      <span className="meta-value">{formatDateUTC(appt.date)}</span>
                    </div>
                    <div className="meta-item">
                      <span className="meta-label">Time Slot</span>
                      <span className="meta-value">{appt.timeSlot}</span>
                    </div>
                    <div className="meta-item">
                      <span className="meta-label">Visit Type</span>
                      <span className="meta-value">
                        {appt.visitType === 'video' ? 'Video Consultation' : 'In-Person'}
                      </span>
                    </div>
                    <div className="meta-item">
                      <span className="meta-label">Fee</span>
                      <span className="meta-value">₹{appt.fee}</span>
                    </div>
                  </div>

                  <div className="appointment-card-footer">
                    <span className="meta-label">
                      {action
                        ? 'Next step'
                        : appt.status === 'completed'
                          ? 'Visit completed'
                          : 'Cancelled by patient'}
                    </span>
                    <div className="appointment-card-actions">
                      {appt.visitType === 'video' &&
                        ['booked', 'checked-in', 'in-consultation'].includes(appt.status) && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setVideoAppt(appt)}
                          >
                            Join Video Call
                          </button>
                        )}
                      {action && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={updatingApptId === appt._id}
                          onClick={() => handleAdvanceStatus(appt, action.next)}
                        >
                          {updatingApptId === appt._id ? 'Updating...' : action.label}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <VideoCallModal
        open={Boolean(videoAppt)}
        appointment={videoAppt}
        personLabel="Patient"
        personName={videoAppt?.patientId?.name || 'Patient'}
        personSub={videoAppt?.patientId?.phone || ''}
        userName={doctorProfile?.name || user?.name || 'Doctor'}
        onGetToken={(id) => getVideoToken(id, token)}
        onClose={() => setVideoAppt(null)}
      />
    </section>
  );
}
