import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DoctorCardSkeleton, Skeleton, SlotSkeleton, Spinner } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { bookAppointment, getDoctors, payAppointment } from '../services/api';

const TIME_SLOTS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'];

const SPEC_ICONS = {
  Cardiology: '❤️',
  Orthopedics: '🦴',
  Dermatology: '✨',
  Neurology: '🧠',
  Pediatrics: '🧒',
};

const CARD_GRADIENTS = [
  'linear-gradient(135deg,#04201c 0%,#0a7a64 58%,#00c48c 100%)',
  'linear-gradient(135deg,#1e1b4b 0%,#6d28d9 55%,#db2777 100%)',
  'linear-gradient(135deg,#431407 0%,#ea580c 55%,#f59e0b 100%)',
  'linear-gradient(135deg,#0f172a 0%,#334155 55%,#64748b 100%)',
];

function feeFor(doctor, visitType) {
  if (!doctor) return 0;
  return visitType === 'video' ? Math.round(doctor.consultationFee * 0.8) : doctor.consultationFee;
}

function formatDateDDMMYYYY(value) {
  if (!value) return '—';
  const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(
    2,
    '0'
  )}/${d.getUTCFullYear()}`;
}

export default function BookAppointmentPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const todayStr = new Date().toISOString().slice(0, 10);

  const [doctors, setDoctors] = useState([]);
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(todayStr);
  const [timeSlot, setTimeSlot] = useState('09:00');
  const [visitType, setVisitType] = useState('in-person');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loadingDoctors, setLoadingDoctors] = useState(true);

  const [booked, setBooked] = useState(null);
  const [payMethod, setPayMethod] = useState('card');
  const [cardNumber, setCardNumber] = useState('');
  const [simulateFail, setSimulateFail] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');
  const [paid, setPaid] = useState(null);

  useEffect(() => {
    let active = true;
    getDoctors()
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res) ? res : res?.doctors || res?.data || [];
        setDoctors(list);
      })
      .catch(() => {
        if (active) setError('Could not load the doctor list.');
      })
      .finally(() => {
        if (active) setLoadingDoctors(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedDoctor = doctors.find((d) => d._id === doctorId);
  // Derive payableFee during render from selectedDoctor and visitType (never stored in state)
  const payableFee = feeFor(selectedDoctor, visitType);
  const saving =
    selectedDoctor && visitType === 'video' ? selectedDoctor.consultationFee - payableFee : 0;

  async function handleSubmit(e) {
    if (e) e.preventDefault();
    if (!doctorId) {
      setError('Please select a doctor.');
      return;
    }
    setMessage('');
    setError('');
    setSubmitting(true);
    try {
      const res = await bookAppointment({ doctorId, date, timeSlot, visitType }, token);
      const created = res?.appointment || res?.data || res;
      setBooked(created);
      setMessage('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setError(err.message || 'Booking failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePay(e) {
    if (e) e.preventDefault();
    if (!booked?._id) return;
    if (payMethod === 'card' && !cardNumber.trim()) {
      setPayError('Please enter a card number.');
      return;
    }
    setPayError('');
    setPaying(true);
    try {
      const payload = {
        method: payMethod,
        ...(payMethod === 'card' ? { cardNumber: cardNumber.replace(/\s+/g, '') } : {}),
        fail: simulateFail,
      };
      const res = await payAppointment(booked._id, payload, token);
      const data = res?.appointment || res?.data || {};
      const txn = res?.transactionId || data.transactionId || '';
      setPaid({
        transactionId: txn,
        paymentStatus: data.paymentStatus || 'paid',
      });
      setBooked((prev) =>
        prev ? { ...prev, ...data, paymentStatus: 'paid', transactionId: txn } : prev
      );
      setMessage(
        `Payment successful! Your appointment ${data.appointmentNo || booked.appointmentNo} is confirmed and marked Paid.`
      );
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setPayError(err.message || 'Payment failed. Please try again.');
    } finally {
      setPaying(false);
    }
  }

  function resetBooking() {
    setBooked(null);
    setPaid(null);
    setMessage('');
    setError('');
    setPayError('');
    setCardNumber('');
    setSimulateFail(false);
    setPayMethod('card');
    setDoctorId('');
    setDate(todayStr);
  }

  if (loadingDoctors) {
    return (
      <main className="page page-narrow" aria-label="Loading doctors and slots">
        <div className="page-head">
          <div>
            <h1>Book appointment</h1>
            <Skeleton width={280} height={14} style={{ marginTop: 8 }} />
          </div>
          <Skeleton width={150} height={28} radius={999} />
        </div>
        <div className="book-layout">
          <div>
            <section className="card book-card">
              <Skeleton width="45%" height={20} />
              <div
                className="doctor-grid"
                style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}
              >
                {[0, 1, 2, 3].map((n) => (
                  <DoctorCardSkeleton key={n} />
                ))}
              </div>
            </section>
            <section className="card book-card">
              <Skeleton width="40%" height={20} />
              <div style={{ display: 'grid', gap: 16, marginTop: 16 }}>
                <Skeleton height={48} radius={16} />
                <SlotSkeleton />
              </div>
            </section>
          </div>
          <aside className="summary" aria-hidden="true">
            <div className="summary-inner">
              <Skeleton width="40%" height={12} />
              <Skeleton height={48} style={{ marginTop: 16 }} />
              <Skeleton height={14} style={{ marginTop: 20 }} />
              <Skeleton height={14} style={{ marginTop: 10 }} />
              <Skeleton height={34} style={{ marginTop: 20 }} />
            </div>
          </aside>
        </div>
      </main>
    );
  }

  return (
    <main className="page page-narrow">
      <div className="page-head">
        <div>
          <h1>Book appointment</h1>
          <p>Pick a doctor, tap a slot, confirm. The fee updates live — no surprises.</p>
        </div>
        <span className="auth-mode-tag">🛡️ Slot locked on confirm</span>
      </div>

      {!booked ? (
        <div className="book-layout">
          <form onSubmit={handleSubmit} className="form" style={{ gap: 0 }}>
            <section className="card book-card">
              <p className="step-title">
                <span className="step-num-badge">1</span> Choose your doctor
              </p>
              <div
                className="doctor-grid"
                style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}
              >
                {doctors.map((d, i) => {
                  const active = selectedDoctor?._id === d._id;
                  return (
                    <button
                      key={d._id}
                      type="button"
                      className={`doctor-card ${active ? 'selected' : ''}`}
                      style={{
                        borderWidth: 2,
                        borderColor: active ? 'var(--accent)' : 'var(--border)',
                        background: active ? 'var(--accent-soft)' : 'var(--surface)',
                      }}
                      disabled={!d.isAvailable}
                      onClick={() => {
                        setDoctorId(d._id);
                        setError('');
                      }}
                      aria-pressed={active}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 14 }}>
                        <span
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 16,
                            display: 'grid',
                            placeItems: 'center',
                            color: '#fff',
                            fontSize: 19,
                            flexShrink: 0,
                            background: CARD_GRADIENTS[i % 4],
                          }}
                        >
                          {SPEC_ICONS[d.specialization] || '🩺'}
                        </span>
                        <span style={{ minWidth: 0 }}>
                          <span
                            style={{
                              display: 'block',
                              fontWeight: 700,
                              fontSize: 14,
                              lineHeight: 1.3,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {d.name}
                          </span>
                          <span
                            style={{
                              display: 'block',
                              fontSize: 12,
                              color: 'var(--dim)',
                              marginTop: 2,
                            }}
                          >
                            {d.specialization}
                          </span>
                        </span>
                        {active && (
                          <span
                            style={{
                              marginLeft: 'auto',
                              width: 24,
                              height: 24,
                              borderRadius: '50%',
                              display: 'grid',
                              placeItems: 'center',
                              color: '#fff',
                              flexShrink: 0,
                              background: 'var(--accent)',
                              fontSize: 12,
                              fontWeight: 800,
                            }}
                          >
                            ✓
                          </span>
                        )}
                      </span>
                      <span
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          fontSize: 13,
                          fontWeight: 700,
                          padding: '0 14px 14px',
                        }}
                      >
                        <span>
                          ₹{d.consultationFee}{' '}
                          <span style={{ fontWeight: 500, color: 'var(--dim)' }}>in-person</span>
                        </span>
                        <span style={{ color: 'var(--violet-fg)' }}>
                          ₹{Math.round(d.consultationFee * 0.8)} video
                        </span>
                      </span>
                      {!d.isAvailable && (
                        <span
                          style={{
                            display: 'block',
                            fontSize: 12,
                            fontWeight: 700,
                            color: 'var(--dim)',
                            padding: '0 14px 14px',
                          }}
                        >
                          Unavailable today
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <label className="sr-only">
                Doctor (list)
                <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} required>
                  <option value="">Select a doctor</option>
                  {doctors.map((d) => (
                    <option key={d._id} value={d._id} disabled={!d.isAvailable}>
                      {d.name} — {d.specialization} (₹{d.consultationFee})
                      {!d.isAvailable ? ' — not available' : ''}
                    </option>
                  ))}
                </select>
              </label>
            </section>

            <section className="card book-card">
              <p className="step-title">
                <span className="step-num-badge">2</span> Date &amp; time slot
              </p>
              <div style={{ display: 'grid', gap: 16, marginTop: 16 }}>
                <div>
                  <label style={{ fontSize: 13, fontWeight: 700 }}>
                    Date
                    <input
                      type="date"
                      min={todayStr}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      required
                      style={{
                        width: '100%',
                        marginTop: 6,
                        padding: '12px 16px',
                        border: '1px solid var(--border)',
                        borderRadius: 16,
                        fontWeight: 600,
                        background: 'var(--surface)',
                        color: 'var(--text)',
                        fontFamily: 'inherit',
                      }}
                    />
                  </label>
                  <p className="muted small" style={{ marginTop: 8 }}>
                    Clinic slots run 09:00 – 12:30, every 30 minutes.
                  </p>
                </div>
                <div>
                  <label style={{ fontSize: 13, fontWeight: 700 }}>Time slot</label>
                  <div className="slot-grid" role="group" aria-label="Time slot">
                    {TIME_SLOTS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={`slot-chip ${timeSlot === s ? 'selected' : ''}`}
                        onClick={() => setTimeSlot(s)}
                        aria-pressed={timeSlot === s}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <section className="card book-card">
              <p className="step-title">
                <span className="step-num-badge">3</span> How will you meet?
              </p>
              <div className="visit-cards">
                <button
                  type="button"
                  className={`visit-card ${visitType === 'in-person' ? 'selected' : ''}`}
                  onClick={() => setVisitType('in-person')}
                  aria-pressed={visitType === 'in-person'}
                >
                  <span className="visit-icon">🏥</span>
                  <b>In-person</b>
                  <span className="visit-sub">Visit the clinic, full fee</span>
                  <span className="visit-fee">₹{selectedDoctor?.consultationFee ?? '—'}</span>
                </button>
                <button
                  type="button"
                  className={`visit-card ${visitType === 'video' ? 'video-selected' : ''}`}
                  onClick={() => setVisitType('video')}
                  aria-pressed={visitType === 'video'}
                >
                  <span className="save-badge">SAVE 20%</span>
                  <span className="visit-icon">📹</span>
                  <b>Video visit</b>
                  <span className="visit-sub">From home, discounted fee</span>
                  <span className="visit-fee" style={{ color: 'var(--violet-fg)' }}>
                    ₹{selectedDoctor ? Math.round(selectedDoctor.consultationFee * 0.8) : '—'}
                  </span>
                </button>
              </div>
            </section>

            {error && <p className="error">{error}</p>}
            {message && <p className="success">{message}</p>}
          </form>

          <aside className="summary" aria-live="polite">
            <div className="summary-inner">
              <p className="summary-eyebrow">YOUR BOOKING</p>
              {selectedDoctor ? (
                <>
                  <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 16,
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 20,
                      }}
                      className="glass"
                    >
                      {SPEC_ICONS[selectedDoctor.specialization] || '🩺'}
                    </span>
                    <div>
                      <p
                        className="font-display"
                        style={{ fontWeight: 800, lineHeight: 1.3, margin: 0, color: '#fff' }}
                      >
                        {selectedDoctor.name}
                      </p>
                      <p style={{ color: 'rgba(236,253,245,.75)', fontSize: 13, margin: 0 }}>
                        {selectedDoctor.specialization}
                      </p>
                    </div>
                  </div>
                  <div style={{ marginTop: 20, display: 'grid', gap: 0 }}>
                    <p className="summary-row">
                      <span style={{ color: 'rgba(209,250,229,.6)' }}>Date</span>
                      <b>{formatDateDDMMYYYY(date)}</b>
                    </p>
                    <p className="summary-row">
                      <span style={{ color: 'rgba(209,250,229,.6)' }}>Time</span>
                      <b>{timeSlot} • 30 min</b>
                    </p>
                    <p className="summary-row">
                      <span style={{ color: 'rgba(209,250,229,.6)' }}>Visit type</span>
                      <b style={{ textTransform: 'capitalize' }}>{visitType}</b>
                    </p>
                    <p className="summary-row">
                      <span style={{ color: 'rgba(209,250,229,.6)' }}>Consultation fee</span>
                      <b>₹{selectedDoctor.consultationFee}</b>
                    </p>
                    {saving > 0 && (
                      <p className="summary-row">
                        <span className="save">Video discount (20%)</span>
                        <b className="save">− ₹{saving}</b>
                      </p>
                    )}
                  </div>
                  <div
                    className="summary-row total"
                    style={{
                      marginTop: 20,
                      paddingTop: 20,
                      borderTop: '1px solid rgba(255,255,255,.15)',
                    }}
                  >
                    <span style={{ fontSize: 14, fontWeight: 600, color: 'rgba(209,250,229,.7)' }}>
                      Payable fee
                    </span>
                    <span>₹{payableFee}</span>
                  </div>
                  <p className="summary-note">
                    Payable fee: ₹{payableFee} — computed live from doctor + visit type.
                  </p>
                </>
              ) : (
                <p style={{ marginTop: 12, color: 'rgba(236,253,245,.8)', fontSize: 14 }}>
                  Select an available doctor to see your total.
                </p>
              )}
              {error && (
                <p className="error" style={{ marginTop: 16 }}>
                  {error}
                </p>
              )}
              <button
                type="button"
                className="btn btn-hero"
                style={{ width: '100%', justifyContent: 'center', marginTop: 20, padding: '16px' }}
                disabled={submitting || !selectedDoctor || !date}
                onClick={handleSubmit}
              >
                {submitting ? (
                  <Spinner label="Reserving your slot…" />
                ) : (
                  <>🔒 {`Continue to payment • ₹${payableFee}`}</>
                )}
              </button>
              <p
                style={{
                  marginTop: 12,
                  textAlign: 'center',
                  fontSize: 11,
                  color: 'rgba(209,250,229,.55)',
                }}
              >
                Free cancellation while status is “booked”
              </p>
            </div>
          </aside>
        </div>
      ) : (
        <div className="book-layout">
          <div className="card book-card">
            {paid ? (
              <div style={{ padding: '24px 0', textAlign: 'center' }}>
                <span
                  style={{
                    margin: '0 auto',
                    width: 64,
                    height: 64,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    background: 'var(--pill-done-bg)',
                    color: 'var(--pill-done-fg)',
                    fontSize: 34,
                  }}
                >
                  ✓
                </span>
                <p className="font-display" style={{ fontWeight: 800, fontSize: 24, marginTop: 16 }}>
                  Payment successful
                </p>
                <p className="muted" style={{ fontSize: 14, marginTop: 6 }}>
                  Your appointment <b>{booked.appointmentNo}</b> is confirmed and marked as paid.
                </p>
                <div
                  style={{
                    margin: '20px auto 0',
                    maxWidth: 380,
                    borderRadius: 16,
                    padding: 16,
                    textAlign: 'left',
                    display: 'grid',
                    gap: 8,
                    fontSize: 14,
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <p style={{ display: 'flex', justifyContent: 'space-between', gap: 12, margin: 0 }}>
                    <span className="muted">Appointment no.</span>
                    <b>{booked.appointmentNo}</b>
                  </p>
                  <p style={{ display: 'flex', justifyContent: 'space-between', gap: 12, margin: 0 }}>
                    <span className="muted">Amount paid</span>
                    <b>₹{booked.fee ?? payableFee}</b>
                  </p>
                  <p style={{ display: 'flex', justifyContent: 'space-between', gap: 12, margin: 0 }}>
                    <span className="muted">Paid via</span>
                    <b style={{ textTransform: 'capitalize' }}>{payMethod}</b>
                  </p>
                  {paid.transactionId && (
                    <p
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 12,
                        margin: 0,
                      }}
                    >
                      <span className="muted">Transaction ID</span>
                      <b style={{ wordBreak: 'break-all', textAlign: 'right' }}>
                        {paid.transactionId}
                      </b>
                    </p>
                  )}
                </div>
                <p className="muted small" style={{ marginTop: 16, fontWeight: 600 }}>
                  Demo payment — no real money was charged.
                </p>
                <div
                  style={{
                    marginTop: 20,
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    gap: 12,
                  }}
                >
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => navigate('/my-appointments')}
                  >
                    View my appointments →
                  </button>
                  <button type="button" className="btn ghost" onClick={resetBooking}>
                    Book another
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <p className="success" role="status" style={{ marginBottom: 16 }}>
                  Appointment Confirmed! Reference: <b>{booked.appointmentNo}</b>
                </p>
                <h2 className="font-display" style={{ fontSize: 20, fontWeight: 800 }}>
                  Demo payment
                </h2>
                <p className="muted small">
                  Demo payment — no real money. Your appointment {booked.appointmentNo} is confirmed
                  and ready for payment.
                </p>
                <p>
                  <b>Amount due: ₹{booked.fee ?? payableFee}</b>
                </p>
                <div className="form">
                  <div className="payment-methods" role="group" aria-label="Payment method">
                    {['card', 'upi', 'wallet'].map((m) => (
                      <button
                        key={m}
                        type="button"
                        className={`pay-method ${payMethod === m ? 'selected' : ''}`}
                        onClick={() => setPayMethod(m)}
                        aria-pressed={payMethod === m}
                      >
                        {m === 'card' ? '💳 Card' : m === 'upi' ? 'UPI' : '👛 Wallet'}
                      </button>
                    ))}
                  </div>
                  {payMethod === 'card' && (
                    <label>
                      Card number
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="4242 4242 4242 4242"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        required
                      />
                    </label>
                  )}
                  <p className="muted small">
                    Test card 4242 4242 4242 4242 works. Card 4000 0000 0000 0002 is declined.
                  </p>
                  <label className="small">
                    <input
                      type="checkbox"
                      checked={simulateFail}
                      onChange={(e) => setSimulateFail(e.target.checked)}
                    />{' '}
                    Simulate failed payment
                  </label>
                  {payError && <p className="error">{payError}</p>}
                  {paying && (
                    <p className="muted">
                      Processing payment… Contacting the demo bank for ₹{booked.fee ?? payableFee}.
                      Please don&apos;t press back.
                    </p>
                  )}
                  <button
                    type="button"
                    className="btn primary"
                    disabled={paying}
                    onClick={handlePay}
                  >
                    {paying ? (
                      <Spinner label="Processing…" />
                    ) : (
                      `Pay ₹${booked.fee ?? payableFee}`
                    )}
                  </button>
                </div>
              </div>
            )}
            {message && !paid && (
              <p className="success" style={{ marginTop: 16 }}>
                {message}
              </p>
            )}
          </div>
          <aside className="summary" aria-live="polite">
            <div className="summary-inner">
              <p className="summary-eyebrow">YOUR BOOKING</p>
              <p style={{ marginTop: 16, color: 'rgba(236,253,245,.9)', fontSize: 14 }}>
                Appointment <b>{booked.appointmentNo}</b> ·{' '}
                {booked.doctorId?.name || selectedDoctor?.name || ''} ·{' '}
                {formatDateDDMMYYYY(booked.date)} · {booked.timeSlot}
              </p>
              <div
                className="summary-row total"
                style={{
                  marginTop: 20,
                  paddingTop: 20,
                  borderTop: '1px solid rgba(255,255,255,.15)',
                }}
              >
                <span style={{ fontSize: 14, fontWeight: 600, color: 'rgba(209,250,229,.7)' }}>
                  Payable fee
                </span>
                <span>₹{booked.fee ?? payableFee}</span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
