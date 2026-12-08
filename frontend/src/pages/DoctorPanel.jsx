import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import AppointmentCard from '../components/AppointmentCard';
import { AppointmentCardSkeleton, Skeleton } from '../components/Skeleton';
import VideoCallPopup from '../components/VideoCallPopup';
import { useAuth } from '../context/AuthContext';
import {
  getDoctorAppointments,
  getVideoToken,
  toggleDoctorAvailability,
  updateAppointmentStatus,
} from '../services/api';

const NEXT_STATUS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};
const VIDEO_JOINABLE = ['booked', 'checked-in', 'in-consultation'];
const RAIL_STEPS = ['Booked', 'Checked-in', 'In consultation', 'Completed'];
const RAIL_COLOURS = ['#2563eb', '#0d9488', '#d97706', '#16a34a'];

export default function DoctorPanel() {
  const { role, user, token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctorProfile, setDoctorProfile] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [advancingId, setAdvancingId] = useState(null);
  const [togglingAvailability, setTogglingAvailability] = useState(false);
  const [videoAppt, setVideoAppt] = useState(null);

  useEffect(() => {
    if (role !== 'doctor') return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await getDoctorAppointments(token);
        if (!cancelled) {
          setDoctorProfile(res?.doctor || null);
          setAppointments(Array.isArray(res?.appointments) ? res.appointments : []);
        }
      } catch (err) {
        if (err.status === 401) {
          logout();
          navigate('/', { replace: true });
          return;
        }
        if (!cancelled) setError(err.message || 'Could not load your appointments.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [role, token, logout, navigate]);

  async function handleAdvance(id, currentStatus) {
    const next = NEXT_STATUS[currentStatus];
    if (!next) return;
    setAdvancingId(id);
    setError('');
    try {
      const res = await updateAppointmentStatus(id, next, token);
      const updated = res?.appointment || res?.data || res;
      setAppointments((prev) =>
        prev.map((a) =>
          a._id === id
            ? {
                ...a,
                ...updated,
                patientId:
                  updated?.patientId && typeof updated.patientId === 'object'
                    ? updated.patientId
                    : a.patientId,
              }
            : a
        )
      );
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err.message || 'Could not update the visit.');
    } finally {
      setAdvancingId(null);
    }
  }

  async function handleToggleAvailability() {
    if (!doctorProfile?._id || togglingAvailability) return;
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
          typeof updated?.isAvailable === 'boolean' ? updated.isAvailable : !prev.isAvailable,
      }));
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err.message || 'Could not update your availability.');
    } finally {
      setTogglingAvailability(false);
    }
  }

  function handleJoinVideo(appointment) {
    const patientName = appointment.patientId?.name || 'Patient';
    setVideoAppt({
      _id: appointment._id,
      appointmentNo: appointment.appointmentNo,
      personLabel: 'Patient',
      personName: patientName,
      personSub: appointment.patientId?.phone || 'Patient visit',
      date: appointment.date,
      timeSlot: appointment.timeSlot,
      fee: appointment.fee,
      paymentStatus: appointment.paymentStatus,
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

  if (role !== 'doctor') {
    return <Navigate to="/my-appointments" replace />;
  }

  const waiting = appointments.filter((a) => a.status === 'booked').length;
  const inRoom = appointments.filter((a) => a.status === 'in-consultation').length;
  const done = appointments.filter((a) => a.status === 'completed').length;

  return (
    <main className="page">
      <section style={{ maxWidth: 960, margin: '0 auto', display: 'grid', gap: 24 }}>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <div className="page-head">
          <div>
            <h1 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="panel-icon">🩺</span> Doctor Panel
            </h1>
            <p style={{ maxWidth: 560 }}>
              Move your own patients through their visit, one step at a time — booked → checked-in
              → in-consultation → completed. For privacy, you only ever see your own patients here.
            </p>
          </div>
          <div className="panel-counts">
            {loading ? (
              [0, 1, 2].map((n) => (
                <div key={n} className="card panel-count">
                  <Skeleton width={40} height={18} style={{ margin: '0 auto' }} />
                  <Skeleton width={52} height={11} style={{ margin: '6px auto 0' }} />
                </div>
              ))
            ) : (
              <>
                <div className="card panel-count">
                  <b>👥 {waiting}</b>
                  <span>Waiting</span>
                </div>
                <div className="card panel-count">
                  <b>🩺 {inRoom}</b>
                  <span>In room</span>
                </div>
                <div className="card panel-count">
                  <b>✓ {done}</b>
                  <span>Done</span>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="card progress-rail-card no-scrollbar">
          <div className="progress-rail-steps" aria-hidden="true">
            {RAIL_STEPS.map((s, i) => (
              <div key={s} className="rail-step">
                <span className="rail-num" style={{ background: RAIL_COLOURS[i] }}>
                  {i + 1}
                </span>
                <span className="rail-label">{s}</span>
                {i < RAIL_STEPS.length - 1 && <span className="rail-line" />}
              </div>
            ))}
          </div>
        </div>

        <section className="card" style={{ borderRadius: 26, padding: 20 }}>
          <h3
            className="font-display"
            style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <span style={{ color: 'var(--accent)' }}>📅</span> Your availability
          </h3>
          <p style={{ fontSize: 13, marginTop: 4, color: 'var(--dim)' }}>
            Only your own profile is shown here — turn yourself off to pause your bookings for the
            day, and patients will see you as unavailable right away.
          </p>
          {loading && !doctorProfile && (
            <div className="avail-row" style={{ marginTop: 16 }}>
              <div style={{ display: 'grid', gap: 6, flex: 1 }}>
                <Skeleton width="45%" height={15} />
                <Skeleton width="30%" height={12} />
              </div>
              <Skeleton width={52} height={30} radius={999} />
            </div>
          )}
          {doctorProfile && (
            <div className="avail-row" style={{ marginTop: 16 }}>
              <div style={{ minWidth: 0 }}>
                <p style={{ fontWeight: 700, fontSize: 14, margin: 0 }}>{doctorProfile.name}</p>
                <p style={{ fontSize: 12, margin: '2px 0 0', color: 'var(--dim)' }}>
                  <span
                    style={{
                      fontWeight: 700,
                      color: doctorProfile.isAvailable ? 'var(--accent)' : undefined,
                    }}
                  >
                    {doctorProfile.isAvailable ? 'Available' : 'Unavailable'}
                  </span>
                </p>
              </div>
              <button
                type="button"
                aria-label={doctorProfile.isAvailable ? 'Go unavailable' : 'Go available'}
                className={`toggle-switch${doctorProfile.isAvailable ? ' on' : ''}`}
                disabled={togglingAvailability}
                onClick={handleToggleAvailability}
              >
                <span className="toggle-knob" />
                <span className="sr-only">{doctorProfile.isAvailable ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          )}
          {togglingAvailability && (
            <p className="muted small" style={{ marginTop: 8 }}>
              Updating…
            </p>
          )}
        </section>

        <section>
          <h3 className="font-display" style={{ fontWeight: 700, fontSize: 18, marginBottom: 12 }}>
            Your appointments{' '}
            {appointments.length > 0 && (
              <span className="count-chip" style={{ marginLeft: 4 }}>
                {appointments.length}
              </span>
            )}
          </h3>
          {loading && (
            <div className="cards" style={{ marginTop: 0 }} aria-label="Loading your appointments">
              {[0, 1, 2].map((n) => (
                <AppointmentCardSkeleton key={n} />
              ))}
            </div>
          )}

          <VideoCallPopup
            open={Boolean(videoAppt)}
            appointment={videoAppt}
            userName={doctorProfile?.name || user?.name || 'Doctor'}
            onGetToken={requestVideoToken}
            onClose={() => setVideoAppt(null)}
          />

          <div className="cards" style={{ marginTop: 0 }}>
            {!loading &&
              appointments.map((a) => {
                const patientName = a.patientId?.name || 'Patient';
                const next = NEXT_STATUS[a.status];
                const canJoinVideo = a.visitType === 'video' && VIDEO_JOINABLE.includes(a.status);
                return (
                  <div key={a._id} style={{ display: 'grid', gap: 8 }}>
                    <AppointmentCard
                      appointmentNo={a.appointmentNo}
                      doctorName={patientName}
                      specialization="Patient visit"
                      date={a.date}
                      timeSlot={a.timeSlot}
                      visitType={a.visitType}
                      status={a.status}
                      fee={a.fee}
                      paymentStatus={a.paymentStatus}
                      transactionId={a.transactionId}
                      onJoinVideo={canJoinVideo ? () => handleJoinVideo(a) : undefined}
                    />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 4px' }}>
                      <p
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: 'var(--dim)',
                          flex: 1,
                          margin: 0,
                        }}
                      >
                        Patient: {patientName}
                      </p>
                      {next && (
                        <button
                          type="button"
                          className="btn primary"
                          style={{ padding: '10px 16px', borderRadius: 12, fontSize: 13 }}
                          disabled={advancingId === a._id}
                          onClick={() => handleAdvance(a._id, a.status)}
                        >
                          {advancingId === a._id ? 'Updating…' : `Advance to ${next} →`}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>

          {!loading && !error && appointments.length === 0 && (
            <div className="card" style={{ borderRadius: 26, padding: 40, textAlign: 'center' }}>
              <p className="font-display" style={{ fontWeight: 800, fontSize: 18 }}>
                No appointments yet
              </p>
              <p style={{ fontSize: 14, marginTop: 4, color: 'var(--dim)' }}>
                Patients who book with you will appear here. For privacy, you only ever see your
                own patients in this panel.
              </p>
            </div>
          )}
        </section>
      </section>
    </main>
  );
}
