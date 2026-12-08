import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppointmentCard from '../components/AppointmentCard';
import { AppointmentCardSkeleton, Skeleton } from '../components/Skeleton';
import VideoCallPopup from '../components/VideoCallPopup';
import { useAuth } from '../context/AuthContext';
import { cancelAppointment, getMyAppointments, getVideoToken } from '../services/api';

const STATUSES = ['All', 'booked', 'checked-in', 'in-consultation', 'completed', 'cancelled'];
const STATUS_LABELS = {
  All: 'All statuses',
  booked: 'Booked',
  'checked-in': 'Checked-in',
  'in-consultation': 'In consultation',
  completed: 'Completed',
  cancelled: 'Cancelled',
};
const VISIT_TYPES = ['All', 'in-person', 'video'];

export default function MyAppointmentsPage() {
  const { token, user, logout } = useAuth();
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [videoAppt, setVideoAppt] = useState(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await getMyAppointments(token);
        const list = Array.isArray(res) ? res : res?.appointments || res?.data || [];
        if (!cancelled) setAppointments(list);
      } catch (err) {
        if (err.status === 401) {
          logout();
          navigate('/', { replace: true });
          return;
        }
        if (!cancelled) setError('Unable to load your appointments. Please try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [token, logout, navigate]);

  function handleJoinVideo(appointmentNo) {
    const target = appointments.find((a) => a.appointmentNo === appointmentNo);
    if (!target) return;
    setVideoAppt({
      _id: target._id,
      appointmentNo: target.appointmentNo,
      personLabel: 'Doctor',
      personName: target.doctorId?.name || 'Unknown doctor',
      personSub: target.doctorId?.specialization,
      date: target.date,
      timeSlot: target.timeSlot,
      fee: target.fee,
      paymentStatus: target.paymentStatus,
    });
  }

  async function requestVideoToken() {
    if (!videoAppt) throw new Error('Video is not available for this appointment yet.');
    const body = await getVideoToken(videoAppt._id, token);
    if (!body?.token) throw new Error(body?.message || 'Video is not available for this appointment yet.');
    return {
      token: body.token,
      appId: body.appId,
      roomId: body.roomId || videoAppt.appointmentNo,
      userID: body.userID || body.userId || user?.id,
    };
  }

  async function handleCancel(appointmentNo) {
    const target = appointments.find((a) => a.appointmentNo === appointmentNo);
    if (!target) return;
    try {
      const res = await cancelAppointment(target._id, token);
      const updated = res?.appointment || res?.data || res;
      setAppointments((prev) =>
        prev.map((a) => {
          if (a._id !== target._id) return a;
          const preservedDoctor =
            updated?.doctorId && typeof updated.doctorId === 'object'
              ? updated.doctorId
              : a.doctorId;
          return { ...a, ...updated, doctorId: preservedDoctor };
        })
      );
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err.message || 'Could not cancel the appointment.');
    }
  }

  const visible = appointments.filter(
    (a) =>
      (statusFilter === 'All' || a.status === statusFilter) &&
      (typeFilter === 'All' || a.visitType === typeFilter)
  );

  const upcoming = appointments.filter((a) => a.status === 'booked').length;

  return (
    <main className="page">
      <section style={{ maxWidth: 960, margin: '0 auto' }}>
        <div className="page-head">
          <div>
            <h1>My appointments</h1>
            {loading ? (
              <Skeleton width={260} height={14} style={{ marginTop: 8 }} />
            ) : (
              <p>
                {appointments.length} total • {upcoming} upcoming — filters apply instantly, no
                re-fetch.
              </p>
            )}
          </div>
          <div className="upcoming-badge">
            <span className="upcoming-icon">📈</span>
            {loading ? (
              <div>
                <Skeleton width={90} height={16} />
                <Skeleton width={70} height={11} style={{ marginTop: 4 }} />
              </div>
            ) : (
              <div>
                <b>{upcoming} upcoming</b>
                <span>booked &amp; waiting</span>
              </div>
            )}
          </div>
        </div>

        <div className="card filter-bar">
          <div className="pill-filters" role="group" aria-label="Filter by status">
            {STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                className={`pill-filter ${statusFilter === s ? 'active' : ''}`}
                onClick={() => setStatusFilter(s)}
                aria-pressed={statusFilter === s}
              >
                {STATUS_LABELS[s]}
              </button>
            ))}
          </div>
          <div className="filter-right">
            <label htmlFor="filter-type">Visit type</label>
            <select
              id="filter-type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              {VISIT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <span className="count-chip">
              {visible.length} of {appointments.length}
            </span>
          </div>
          <label className="sr-only">
            Status
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        </div>

        {error && (
          <p className="error" style={{ marginTop: 16 }}>
            {error}
          </p>
        )}

        {loading && (
          <div className="cards" aria-label="Loading your appointments">
            <Skeleton width="40%" height={14} style={{ marginBottom: 4 }} />
            {[0, 1, 2].map((n) => (
              <AppointmentCardSkeleton key={n} />
            ))}
          </div>
        )}

        <VideoCallPopup
          open={Boolean(videoAppt)}
          appointment={videoAppt}
          userName={user?.name || 'Patient'}
          onGetToken={requestVideoToken}
          onClose={() => setVideoAppt(null)}
        />

        {!loading && !error && visible.length === 0 && (
          <div className="card empty-state">
            <span className="empty-icon">📅</span>
            <h3>No appointments match</h3>
            <p>Try a different filter — or book your first visit from the Book tab.</p>
          </div>
        )}

        <div className="cards" style={{ marginTop: 20 }}>
          {visible.map((a) => (
            <AppointmentCard
              key={a._id}
              appointmentNo={a.appointmentNo}
              doctorName={a.doctorId?.name || 'Unknown doctor'}
              specialization={a.doctorId?.specialization}
              date={a.date}
              timeSlot={a.timeSlot}
              visitType={a.visitType}
              status={a.status}
              fee={a.fee}
              onCancel={handleCancel}
              paymentStatus={a.paymentStatus}
              transactionId={a.transactionId}
              onJoinVideo={handleJoinVideo}
            />
          ))}
        </div>
      </section>
    </main>
  );
}
