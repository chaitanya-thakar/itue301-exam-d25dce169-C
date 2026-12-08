const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');

const parseAndNormalizeUtcDate = (rawDate) => {
  if (rawDate === undefined || rawDate === null) {
    return null;
  }

  const dateStr = String(rawDate).trim();
  if (!dateStr) {
    return null;
  }

  const ymdMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (ymdMatch) {
    const y = Number(ymdMatch[1]);
    const m = Number(ymdMatch[2]);
    const d = Number(ymdMatch[3]);

    const candidate = new Date(Date.UTC(y, m - 1, d));
    if (
      candidate.getUTCFullYear() !== y ||
      candidate.getUTCMonth() !== m - 1 ||
      candidate.getUTCDate() !== d
    ) {
      return null;
    }
    return candidate;
  }

  const ymdPrefixMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymdPrefixMatch) {
    const y = Number(ymdPrefixMatch[1]);
    const m = Number(ymdPrefixMatch[2]);
    const d = Number(ymdPrefixMatch[3]);

    const prefixDate = new Date(Date.UTC(y, m - 1, d));
    if (
      prefixDate.getUTCFullYear() !== y ||
      prefixDate.getUTCMonth() !== m - 1 ||
      prefixDate.getUTCDate() !== d
    ) {
      return null;
    }
  }

  if (!/^\d{4}-\d{2}-\d{2}/.test(dateStr) && isNaN(Date.parse(dateStr))) {
    return null;
  }

  const timestamp = Date.parse(dateStr);
  if (Number.isNaN(timestamp)) {
    return null;
  }

  const parsed = new Date(timestamp);
  return new Date(
    Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate())
  );
};

const validateAppointment = (req, res, next) => {
  const { doctorId, date, timeSlot, visitType } = req.body || {};

  if (!doctorId || !mongoose.isValidObjectId(doctorId)) {
    return res.status(400).json({
      success: false,
      message: 'Valid doctorId is required',
    });
  }

  if (date === undefined || date === null || String(date).trim() === '') {
    return res.status(400).json({
      success: false,
      message: 'Appointment date is required',
    });
  }

  const normalizedDate = parseAndNormalizeUtcDate(date);
  if (!normalizedDate) {
    return res.status(400).json({
      success: false,
      message: 'Invalid appointment date format',
    });
  }

  const now = new Date();
  const todayUTC = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  if (normalizedDate < todayUTC) {
    return res.status(400).json({
      success: false,
      message: 'Appointment date cannot be in the past',
    });
  }

  if (!timeSlot || !Appointment.ALLOWED_TIME_SLOTS.includes(timeSlot)) {
    return res.status(400).json({
      success: false,
      message: `Invalid timeSlot. Allowed values: ${Appointment.ALLOWED_TIME_SLOTS.join(', ')}`,
    });
  }

  const resolvedVisitType = visitType === undefined ? 'in-person' : visitType;
  if (!Appointment.VISIT_TYPES.includes(resolvedVisitType)) {
    return res.status(400).json({
      success: false,
      message: `Invalid visitType. Allowed values: ${Appointment.VISIT_TYPES.join(', ')}`,
    });
  }

  req.normalizedDate = normalizedDate;
  req.normalizedVisitType = resolvedVisitType;
  return next();
};

module.exports = validateAppointment;
