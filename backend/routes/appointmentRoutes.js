const crypto = require('crypto');
const express = require('express');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const User = require('../models/User');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateAppointment = require('../middleware/validateAppointment');
const appointmentEvents = require('../events/appointmentEvents');

const router = express.Router();

const STATUS_ORDER = ['booked', 'checked-in', 'in-consultation', 'completed'];

async function resolveDoctorProfile(userId) {
  let doctor = await Doctor.findOne({ userId }).lean();
  if (doctor) return doctor;

  const user = await User.findById(userId).lean();
  if (user?.name) {
    doctor = await Doctor.findOne({ name: user.name }).lean();
  }
  return doctor || null;
}

router.post(
  '/',
  authGuard,
  authorize('patient'),
  validateAppointment,
  async (req, res, next) => {
    try {
      const { doctorId, timeSlot } = req.body;

      const doctor = await Doctor.findById(doctorId);
      if (!doctor || !doctor.isAvailable) {
        return res.status(400).json({
          success: false,
          message: !doctor
            ? 'Selected doctor not found'
            : 'Selected doctor is currently unavailable',
        });
      }

      const existing = await Appointment.findOne({
        doctorId,
        date: req.normalizedDate,
        timeSlot,
        status: { $ne: 'cancelled' },
      });

      if (existing) {
        return res.status(409).json({
          success: false,
          message: 'This time slot is already booked for the selected doctor.',
        });
      }

      const fee =
        req.normalizedVisitType === 'video'
          ? Math.round(doctor.consultationFee * 0.8)
          : doctor.consultationFee;

      const appointmentNo =
        'MS' +
        Date.now().toString().slice(-6) +
        crypto.randomInt(1000, 9999);

      const appointment = await Appointment.create({
        appointmentNo,
        patientId: req.user.id,
        doctorId,
        date: req.normalizedDate,
        timeSlot,
        visitType: req.normalizedVisitType,
        fee,
        status: 'booked',
      });

      await appointment.populate('doctorId', 'name specialization');

      res.status(201).json({
        success: true,
        appointment,
      });

      try {
        appointmentEvents.emit('appointment-booked', {
          appointmentNo: appointment.appointmentNo,
          doctorName: doctor.name,
          date: req.normalizedDate.toISOString().slice(0, 10),
          timeSlot,
        });
      } catch (emitErr) {
        console.error('[EVENT] Failed to emit appointment-booked:', emitErr.message);
      }
      return undefined;
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/my', authGuard, authorize('patient'), async (req, res, next) => {
  try {
    const userExists = await User.exists({ _id: req.user.id });
    if (!userExists) {
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please log in again.',
      });
    }

    const appointments = await Appointment.find({ patientId: req.user.id })
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      appointments,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/doctor', authGuard, authorize('doctor'), async (req, res, next) => {
  try {
    const userExists = await User.exists({ _id: req.user.id });
    if (!userExists) {
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please log in again.',
      });
    }

    const doctorProfile = await resolveDoctorProfile(req.user.id);
    if (!doctorProfile) {
      return res.status(200).json({
        success: true,
        doctor: null,
        appointments: [],
      });
    }

    const appointments = await Appointment.find({ doctorId: doctorProfile._id })
      .sort({ date: -1, timeSlot: 1 })
      .populate('patientId', 'name email phone')
      .populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      doctor: doctorProfile,
      appointments,
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/cancel', authGuard, authorize('patient'), async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found',
      });
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'You are not allowed to cancel this appointment',
      });
    }

    if (appointment.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: 'Only booked appointments can be cancelled',
      });
    }

    const updated = await Appointment.findOneAndUpdate(
      { _id: req.params.id, patientId: req.user.id, status: 'booked' },
      { $set: { status: 'cancelled' } },
      { new: true }
    ).populate('doctorId', 'name specialization');

    if (!updated) {
      return res.status(400).json({
        success: false,
        message: 'Only booked appointments can be cancelled',
      });
    }

    return res.status(200).json({
      success: true,
      appointment: updated,
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/status', authGuard, authorize('doctor'), async (req, res, next) => {
  try {
    const [appointment, doctorProfile] = await Promise.all([
      Appointment.findById(req.params.id),
      resolveDoctorProfile(req.user.id),
    ]);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found',
      });
    }

    if (doctorProfile && appointment.doctorId.toString() !== doctorProfile._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only update appointments assigned to you',
      });
    }

    const currentIdx = STATUS_ORDER.indexOf(appointment.status);
    if (currentIdx === -1 || currentIdx === STATUS_ORDER.length - 1) {
      return res.status(400).json({
        success: false,
        message: `Cannot advance appointment from '${appointment.status}' status`,
      });
    }

    const nextStatus = STATUS_ORDER[currentIdx + 1];
    const requestedStatus = req.body && req.body.status;
    if (requestedStatus !== undefined && requestedStatus !== nextStatus) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition: next allowed status is '${nextStatus}'`,
      });
    }

    const updated = await Appointment.findOneAndUpdate(
      { _id: req.params.id, status: appointment.status },
      { $set: { status: nextStatus } },
      { new: true }
    )
      .populate('patientId', 'name email phone')
      .populate('doctorId', 'name specialization');

    if (!updated) {
      return res.status(409).json({
        success: false,
        message: 'Appointment status was updated concurrently; please retry',
      });
    }

    return res.status(200).json({
      success: true,
      appointment: updated,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
