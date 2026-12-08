const STATUS_COLORS = {
  booked: {
    backgroundColor: '#dbeafe',
    color: '#1d4ed8',
    borderColor: '#bfdbfe',
  },
  'checked-in': {
    backgroundColor: '#ccfbf1',
    color: '#0f766e',
    borderColor: '#99f6e4',
  },
  'in-consultation': {
    backgroundColor: '#ffedd5',
    color: '#c2410c',
    borderColor: '#fed7aa',
  },
  completed: {
    backgroundColor: '#dcfce7',
    color: '#15803d',
    borderColor: '#bbf7d0',
  },
  cancelled: {
    backgroundColor: '#f1f5f9',
    color: '#475569',
    borderColor: '#cbd5e1',
  },
};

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
  const year = parsed.getUTCFullYear();
  return `${day}/${month}/${year}`;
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
  const statusStyle = STATUS_COLORS[status] || STATUS_COLORS.cancelled;
  const formattedDate = formatDateUTC(date);
  const canJoinVideo =
    visitType === 'video' &&
    ['booked', 'checked-in', 'in-consultation'].includes(status) &&
    typeof onJoinVideo === 'function';

  return (
    <article className="appointment-card" aria-label={`Appointment ${appointmentNo}`}>
      <div className="appointment-card-header">
        <div>
          <span className="appointment-no">{appointmentNo}</span>
          <h2 className="appointment-doctor">{doctorName}</h2>
          {specialization && (
            <p className="page-subtitle" style={{ fontSize: '0.82rem', marginTop: '0.15rem' }}>
              {specialization}
            </p>
          )}
        </div>

        <div className="appointment-badges">
          {visitType === 'video' && <span className="video-tag">VIDEO</span>}
          {paymentStatus === 'paid' && (
            <span className="paid-tag" title={transactionId ? `Txn: ${transactionId}` : 'Paid'}>
              PAID
            </span>
          )}
          <span className="status-badge" style={statusStyle}>
            {status}
          </span>
        </div>
      </div>

      <div className="appointment-meta">
        <div className="meta-item">
          <span className="meta-label">Date</span>
          <span className="meta-value">{formattedDate}</span>
        </div>
        <div className="meta-item">
          <span className="meta-label">Time Slot</span>
          <span className="meta-value">{timeSlot}</span>
        </div>
        <div className="meta-item">
          <span className="meta-label">Visit Type</span>
          <span className="meta-value">
            {visitType === 'video' ? 'Video Consultation' : 'In-Person'}
          </span>
        </div>
        <div className="meta-item">
          <span className="meta-label">Status</span>
          <span className="meta-value">{status}</span>
        </div>
      </div>

      <div className="appointment-card-footer">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
          <span className="fee-display">₹{fee}</span>
          {transactionId && (
            <span className="meta-label" style={{ fontSize: '0.72rem' }}>
              Ref: {transactionId}
            </span>
          )}
        </div>
        <div className="appointment-card-actions">
          {canJoinVideo && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onJoinVideo}
            >
              Join Video Call
            </button>
          )}
          {status === 'booked' && typeof onCancel === 'function' && (
            <button
              type="button"
              className="btn btn-danger-outline"
              onClick={() => onCancel(appointmentNo)}
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
