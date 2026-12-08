import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { bookAppointment, getDoctors, payAppointment } from '../services/api';

const TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
];

function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}

export default function BookAppointmentPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const today = getTodayDateString();

  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [doctorsError, setDoctorsError] = useState('');

  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(today);
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0]);
  const [visitType, setVisitType] = useState('in-person');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [bookedConfirmation, setBookedConfirmation] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [paying, setPaying] = useState(false);
  const [paymentError, setPaymentError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadDoctors() {
      setLoadingDoctors(true);
      setDoctorsError('');
      try {
        const res = await getDoctors();
        const list = Array.isArray(res) ? res : res?.doctors || res?.data || [];
        if (!active) return;
        setDoctors(list);
        if (list.length > 0) {
          const firstAvailable = list.find((doc) => doc.isAvailable) || list[0];
          setDoctorId(firstAvailable._id);
        }
      } catch (err) {
        if (!active) return;
        setDoctorsError(err.message || 'Unable to load doctors list.');
      } finally {
        if (active) {
          setLoadingDoctors(false);
        }
      }
    }

    loadDoctors();

    const handleDemoPay = async (simulateFail = false) => {
    if (!bookedConfirmation?._id || paying) return;
    setPaying(true);
    setPaymentError('');
    try {
      const res = await payAppointment(
        bookedConfirmation._id,
        { method: paymentMethod, fail: simulateFail },
        token
      );
      const updated = res?.appointment || res;
      setBookedConfirmation((prev) =>
        prev
          ? {
              ...prev,
              paymentStatus: updated?.paymentStatus || 'paid',
              transactionId: updated?.transactionId || res?.transactionId || 'PAID',
            }
          : prev
      );
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setPaymentError(err.message || 'Demo payment failed. Try again.');
    } finally {
      setPaying(false);
    }
  };

  return () => {
      active = false;
    };
  }, []);

  // Derive payableFee directly during render from selectedDoctor and visitType (never in useState)
  const selectedDoctor = doctors.find((doc) => doc._id === doctorId) || null;
  const payableFee = selectedDoctor
    ? visitType === 'video'
      ? Math.round(selectedDoctor.consultationFee * 0.8)
      : selectedDoctor.consultationFee
    : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!doctorId) {
      setSubmitError('Please select a doctor.');
      return;
    }

    setSubmitError('');
    setBookedConfirmation(null);
    setSubmitting(true);

    try {
      const res = await bookAppointment(
        {
          doctorId,
          date,
          timeSlot,
          visitType,
        },
        token
      );

      const created = res?.appointment || res?.data || res;
      setPaymentError('');
      setBookedConfirmation({
        _id: created?._id,
        appointmentNo: created?.appointmentNo,
        fee: created?.fee ?? payableFee,
        doctorName: selectedDoctor?.name,
        date,
        timeSlot,
        visitType,
        paymentStatus: created?.paymentStatus || 'pending',
        transactionId: created?.transactionId || null,
      });
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setSubmitError(err.message || 'Failed to book appointment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoPay = async (simulateFail = false) => {
    if (!bookedConfirmation?._id || paying) return;
    setPaying(true);
    setPaymentError('');
    try {
      const res = await payAppointment(
        bookedConfirmation._id,
        { method: paymentMethod, fail: simulateFail },
        token
      );
      const updated = res?.appointment || res;
      setBookedConfirmation((prev) =>
        prev
          ? {
              ...prev,
              paymentStatus: updated?.paymentStatus || 'paid',
              transactionId: updated?.transactionId || res?.transactionId || 'PAID',
            }
          : prev
      );
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setPaymentError(err.message || 'Demo payment failed. Try again.');
    } finally {
      setPaying(false);
    }
  };

  return (
    <section aria-labelledby="book-heading">
      <div className="page-header">
        <div>
          <h1 id="book-heading" className="page-title">
            Book an Appointment
          </h1>
          <p className="page-subtitle">
            Choose a specialist, preferred time slot, and in-person or video consultation.
          </p>
        </div>
      </div>

      <div className="booking-layout">
        <div className="card card-elevated">
          {doctorsError && (
            <div className="alert alert-error" role="alert" style={{ marginBottom: '1rem' }}>
              {doctorsError}
            </div>
          )}

          {submitError && (
            <div className="alert alert-error" role="alert" style={{ marginBottom: '1rem' }}>
              {submitError}
            </div>
          )}

          {bookedConfirmation && (
            <div style={{ marginBottom: '1rem' }}>
              <div className="alert alert-success" role="status">
                <strong>Appointment Confirmed!</strong> Booking Reference:{' '}
                <strong>{bookedConfirmation.appointmentNo}</strong>.{' '}
                <Link to="/my-appointments" style={{ textDecoration: 'underline', fontWeight: 700 }}>
                  View My Appointments
                </Link>
              </div>

              {bookedConfirmation._id && (
                <div className="demo-payment-card" aria-label="Optional demo payment">
                  <div className="demo-payment-header">
                    <div>
                      <strong>Fee Settlement (Optional Demo Payment)</strong>
                      <p className="muted-subtext" style={{ margin: '0.15rem 0 0' }}>
                        Amount: ₹{bookedConfirmation.fee} · Status:{' '}
                        <strong>{bookedConfirmation.paymentStatus}</strong>
                        {bookedConfirmation.transactionId
                          ? ` · Txn ${bookedConfirmation.transactionId}`
                          : ''}
                      </p>
                    </div>
                    {bookedConfirmation.paymentStatus === 'paid' && (
                      <span className="paid-tag">PAID</span>
                    )}
                  </div>

                  {paymentError && (
                    <div className="alert alert-error" role="alert" style={{ marginTop: '0.6rem' }}>
                      {paymentError}
                    </div>
                  )}

                  {bookedConfirmation.paymentStatus !== 'paid' && (
                    <div className="demo-payment-controls">
                      <div className="payment-method-row" role="group" aria-label="Payment method">
                        {[
                          { id: 'upi', label: 'UPI' },
                          { id: 'card', label: 'Card' },
                          { id: 'cash', label: 'Pay at Clinic' },
                        ].map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            className={`btn btn-sm ${
                              paymentMethod === m.id ? 'btn-primary' : 'btn-secondary'
                            }`}
                            onClick={() => setPaymentMethod(m.id)}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={paying}
                        onClick={() => handleDemoPay(false)}
                      >
                        {paying ? 'Processing...' : `Pay ₹${bookedConfirmation.fee} Now`}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {loadingDoctors ? (
            <div className="loading-state" role="status">
              <div className="spinner" aria-hidden="true" />
              <p>Loading available doctors...</p>
            </div>
          ) : (
            <form className="form-stack" onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="book-doctor" className="form-label">
                  Select Doctor
                </label>
                <select
                  id="book-doctor"
                  className="form-control"
                  value={doctorId}
                  onChange={(e) => {
                    setDoctorId(e.target.value);
                    setSubmitError('');
                    setBookedConfirmation(null);
                  }}
                  required
                >
                  {doctors.length === 0 && (
                    <option value="">No doctors available</option>
                  )}
                  {doctors.map((doc) => (
                    <option key={doc._id} value={doc._id}>
                      {doc.name} — {doc.specialization} (₹{doc.consultationFee})
                      {doc.isAvailable === false ? ' [Unavailable]' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="book-date" className="form-label">
                  Appointment Date
                </label>
                <input
                  id="book-date"
                  type="date"
                  className="form-control"
                  value={date}
                  min={today}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setSubmitError('');
                    setBookedConfirmation(null);
                  }}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="book-slot" className="form-label">
                  Time Slot
                </label>
                <select
                  id="book-slot"
                  className="form-control"
                  value={timeSlot}
                  onChange={(e) => {
                    setTimeSlot(e.target.value);
                    setSubmitError('');
                    setBookedConfirmation(null);
                  }}
                  required
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <span className="form-label">Visit Type</span>
                <div className="radio-group" role="radiogroup" aria-label="Visit type">
                  <label
                    className={`radio-card ${visitType === 'in-person' ? 'selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="visitType"
                      value="in-person"
                      checked={visitType === 'in-person'}
                      onChange={(e) => {
                        setVisitType(e.target.value);
                        setSubmitError('');
                        setBookedConfirmation(null);
                      }}
                    />
                    <span>In-Person Visit</span>
                  </label>
                  <label
                    className={`radio-card ${visitType === 'video' ? 'selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="visitType"
                      value="video"
                      checked={visitType === 'video'}
                      onChange={(e) => {
                        setVisitType(e.target.value);
                        setSubmitError('');
                        setBookedConfirmation(null);
                      }}
                    />
                    <span>Video (20% off)</span>
                  </label>
                </div>
              </div>

              {payableFee !== null && (
                <div className="fee-summary-box" aria-live="polite">
                  <div>
                    <div className="fee-summary-value">Payable fee: ₹{payableFee}</div>
                    {visitType === 'video' && (
                      <div className="fee-discount-note">
                        Includes 20% video consultation discount
                      </div>
                    )}
                  </div>
                </div>
              )}

              {selectedDoctor && selectedDoctor.isAvailable === false && (
                <div className="alert alert-error" role="status">
                  {selectedDoctor.name} is currently unavailable for appointments.
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={submitting || doctors.length === 0}
              >
                {submitting ? 'Confirming Booking...' : 'Confirm Appointment'}
              </button>
            </form>
          )}
        </div>

        <aside className="card" aria-label="Clinic specialists summary">
          <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>Clinic Specialists</h2>
          <p className="page-subtitle" style={{ marginBottom: '1rem' }}>
            Video consultations receive an automatic 20% fee discount.
          </p>

          {loadingDoctors ? (
            <p style={{ color: 'var(--ms-text-muted)' }}>Fetching specialist directory...</p>
          ) : doctors.length === 0 ? (
            <p style={{ color: 'var(--ms-text-muted)' }}>No specialists found.</p>
          ) : (
            <div className="doctor-list">
              {doctors.map((doc) => (
                <button
                  key={doc._id}
                  type="button"
                  className={`doctor-row doctor-row-selectable ${
                    doc._id === doctorId ? 'selected' : ''
                  }`}
                  onClick={() => {
                    setDoctorId(doc._id);
                    setSubmitError('');
                    setBookedConfirmation(null);
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span className="doctor-avatar-badge" aria-hidden="true">
                      {(doc.name || 'DR').replace(/^Dr\.\s*/i, '').slice(0, 2).toUpperCase()}
                    </span>
                    <div className="doctor-row-info" style={{ textAlign: 'left' }}>
                      <h3>{doc.name}</h3>
                      <p>
                        {doc.specialization} · Base ₹{doc.consultationFee}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`availability-pill ${
                      doc.isAvailable ? 'available' : 'unavailable'
                    }`}
                  >
                    {doc.isAvailable ? 'Available' : 'Unavailable'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
