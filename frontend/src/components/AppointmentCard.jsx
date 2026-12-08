const STATUS = {
  booked: { bg: '#dbeafe', fg: '#1e40af', dot: '#2563eb', label: 'Booked' },
  'checked-in': { bg: '#ccfbf1', fg: '#115e59', dot: '#0d9488', label: 'Checked in' },
  'in-consultation': { bg: '#fef3c7', fg: '#92400e', dot: '#d97706', label: 'In consultation' },
  completed: { bg: '#dcfce7', fg: '#166534', dot: '#16a34a', label: 'Completed' },
  cancelled: { bg: '#e5e7eb', fg: '#374151', dot: '#6b7280', label: 'Cancelled' },
};

const VIDEO_JOINABLE = ['booked', 'checked-in', 'in-consultation'];

function initials(name) {
  return (name || '?')
    .replace(/^Dr\.?\s+/i, '')
    .split(' ')
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function formatDateUTC(value) {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    const iso = String(value).slice(0, 10);
    const parts = iso.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : String(value);
  }
  const day = String(parsed.getUTCDate()).padStart(2, '0');
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${parsed.getUTCFullYear()}`;
}

export default function AppointmentCard({
  appointmentNo,
  doctorName,
  specialization,
  date,
  timeSlot,
  visitType,
  status,
  fee,
  onCancel,
  paymentStatus,
  transactionId,
  onJoinVideo,
}) {
  const c = STATUS[status] || STATUS.booked;
  const formattedDate = formatDateUTC(date);
  const isVideo = visitType === 'video';
  const canJoinVideo =
    isVideo && VIDEO_JOINABLE.includes(status) && typeof onJoinVideo === 'function';
  const isCancelled = status === 'cancelled';

  return (
    <article
      className={`card appointment-card${isCancelled ? ' cancelled' : ''}`}
      aria-label={`Appointment ${appointmentNo}`}
    >
      <div className="card-head">
        <span className="doc-avatar" aria-hidden="true">
          {initials(doctorName)}
        </span>
        <div>
          <strong>{doctorName}</strong>
          <div className="muted small">
            {specialization || 'General consultation'} • {appointmentNo}
          </div>
        </div>
        <span style={{ flex: 1 }} />
        <span className="pill" style={{ background: c.bg, color: c.fg }}>
          <span className="pill-dot" style={{ background: c.dot }} />
          {c.label}
        </span>
      </div>
      <div className="appt-grid">
        <div className="appt-cell">
          <span className="appt-icon" aria-hidden="true">
            📅
          </span>
          <div>
            <span className="label">Date</span>
            <b>{formattedDate}</b>
          </div>
        </div>
        <div className="appt-cell">
          <span className="appt-icon" aria-hidden="true">
            🕐
          </span>
          <div>
            <span className="label">Time</span>
            <b>{timeSlot}</b>
            <span className="sub">30 min slot</span>
          </div>
        </div>
        <div className="appt-cell">
          <span className="appt-icon amber" aria-hidden="true">
            ₹
          </span>
          <div>
            <span className="label">{paymentStatus === 'paid' ? 'Fee paid' : 'Fee'}</span>
            <b>
              ₹{fee}{' '}
              {paymentStatus === 'paid' && <span className="paid-tag">✓ PAID</span>}
              {paymentStatus === 'failed' && <span className="failed-tag">⚠ PAYMENT FAILED</span>}
            </b>
            {paymentStatus === 'paid' && transactionId && (
              <span className="sub">Txn {transactionId}</span>
            )}
          </div>
        </div>
        <div className="appt-cell">
          <span className={`appt-icon${isVideo ? ' violet' : ''}`} aria-hidden="true">
            {isVideo ? '📹' : '📍'}
          </span>
          <div>
            <span className="label">Visit</span>
            <b style={{ textTransform: 'capitalize' }}>
              {visitType}
              {isVideo && (
                <span className="video-tag" style={{ marginLeft: 6 }}>
                  VIDEO
                </span>
              )}
            </b>
          </div>
        </div>
      </div>
      {(canJoinVideo || (status === 'booked' && typeof onCancel === 'function')) && (
        <div className="appt-actions">
          {canJoinVideo && (
            <button
              type="button"
              className="btn btn-video"
              onClick={() => onJoinVideo(appointmentNo)}
            >
              📹 Join video call
            </button>
          )}
          {status === 'booked' && typeof onCancel === 'function' && (
            <button
              type="button"
              className="btn btn-cancel"
              onClick={() => onCancel(appointmentNo)}
            >
              ✕ Cancel
            </button>
          )}
        </div>
      )}
    </article>
  );
}
