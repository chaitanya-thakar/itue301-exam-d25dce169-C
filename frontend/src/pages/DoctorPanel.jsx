import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getDoctors, toggleDoctorAvailability } from '../services/api';

const WORKFLOW_STEPS = [
  'booked',
  'checked-in',
  'in-consultation',
  'completed',
];

export default function DoctorPanel() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState('');

  useEffect(() => {
    let active = true;

    async function loadDoctors() {
      setLoading(true);
      setError('');
      try {
        const res = await getDoctors();
        const list = Array.isArray(res) ? res : res?.doctors || res?.data || [];
        if (!active) return;
        setDoctors(list);
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Unable to load doctor directory.');
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadDoctors();

    return () => {
      active = false;
    };
  }, []);

  const handleToggleAvailability = async (doctor) => {
    setUpdatingId(doctor._id);
    setError('');

    try {
      const res = await toggleDoctorAvailability(
        doctor._id,
        !doctor.isAvailable,
        token
      );
      const updated = res?.doctor || res?.data || res;

      setDoctors((prev) =>
        prev.map((item) =>
          item._id === doctor._id
            ? {
                ...item,
                ...updated,
                isAvailable:
                  typeof updated?.isAvailable === 'boolean'
                    ? updated.isAvailable
                    : !doctor.isAvailable,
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
      setError(err.message || 'Failed to update doctor availability.');
    } finally {
      setUpdatingId('');
    }
  };

  return (
    <section aria-labelledby="doctor-panel-heading">
      <div className="page-header">
        <div>
          <h1 id="doctor-panel-heading" className="page-title">
            Doctor Panel
          </h1>
          <p className="page-subtitle">
            Consultation status workflow and specialist availability management.
          </p>
        </div>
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

      <div className="card">
        <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>
          Doctor Availability Directory
        </h2>
        <p className="page-subtitle" style={{ marginBottom: '1rem' }}>
          Toggle availability to update specialist status and invalidate the doctor list cache.
        </p>

        {error && (
          <div className="alert alert-error" role="alert" style={{ marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        {loading ? (
          <div className="loading-state" role="status">
            <div className="spinner" aria-hidden="true" />
            <p>Loading doctors...</p>
          </div>
        ) : doctors.length === 0 ? (
          <div className="empty-state">No doctors found.</div>
        ) : (
          <div className="doctor-list">
            {doctors.map((doctor) => (
              <div key={doctor._id} className="doctor-row">
                <div className="doctor-row-info">
                  <h3>{doctor.name}</h3>
                  <p>
                    {doctor.specialization} · Fee ₹{doctor.consultationFee}
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <span
                    className={`availability-pill ${
                      doctor.isAvailable ? 'available' : 'unavailable'
                    }`}
                  >
                    {doctor.isAvailable ? 'Available' : 'Unavailable'}
                  </span>

                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={updatingId === doctor._id}
                    onClick={() => handleToggleAvailability(doctor)}
                  >
                    {updatingId === doctor._id
                      ? 'Updating...'
                      : doctor.isAvailable
                        ? 'Mark Unavailable'
                        : 'Mark Available'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
