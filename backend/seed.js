require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const User = require('./models/User');
const Doctor = require('./models/Doctor');
const Appointment = require('./models/Appointment');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/medislot_exam';

async function seed() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log(`Connected to MongoDB: ${MONGO_URI}`);

    await Promise.all([
      Appointment.deleteMany({}),
      Doctor.deleteMany({}),
      User.deleteMany({}),
    ]);

    const doctors = await Doctor.insertMany([
      {
        name: 'Dr. Aarti Mehta',
        specialization: 'Cardiology',
        consultationFee: 800,
        isAvailable: true,
      },
      {
        name: 'Dr. Rohan Patel',
        specialization: 'Orthopedics',
        consultationFee: 600,
        isAvailable: true,
      },
      {
        name: 'Dr. Priya Shah',
        specialization: 'Dermatology',
        consultationFee: 500,
        isAvailable: true,
      },
      {
        name: 'Dr. Vikram Joshi',
        specialization: 'Neurology',
        consultationFee: 1200,
        isAvailable: false,
      },
    ]);

    const [aarti, rohan, priya] = doctors;
    const [patientPassword, doctorPassword] = await Promise.all([
      bcrypt.hash('Patient@123', 10),
      bcrypt.hash('Doctor@123', 10),
    ]);

    const users = await User.insertMany([
      {
        name: 'Chaitanya Thakar',
        email: 'patient@medislot.com',
        password: patientPassword,
        phone: '9876543210',
        role: 'patient',
      },
      {
        name: 'Dr. Aarti Mehta',
        email: 'doctor@medislot.com',
        password: doctorPassword,
        phone: '9876501234',
        role: 'doctor',
      },
    ]);

    const patientUser = users[0];
    const now = new Date();
    const futureDate = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 2)
    );

    const appointments = await Appointment.insertMany([
      {
        appointmentNo: 'MS20260001',
        patientId: patientUser._id,
        doctorId: priya._id,
        date: futureDate,
        timeSlot: '09:00',
        visitType: 'video',
        fee: 400,
        status: 'booked',
      },
      {
        appointmentNo: 'MS20260002',
        patientId: patientUser._id,
        doctorId: rohan._id,
        date: futureDate,
        timeSlot: '10:30',
        visitType: 'in-person',
        fee: 600,
        status: 'completed',
      },
      {
        appointmentNo: 'MS20260003',
        patientId: patientUser._id,
        doctorId: aarti._id,
        date: futureDate,
        timeSlot: '11:30',
        visitType: 'in-person',
        fee: 800,
        status: 'cancelled',
      },
    ]);

    console.log('Seeded doctors:', doctors.length);
    console.log('Seeded users:', users.map((u) => `${u.email} (${u.role})`).join(', '));
    console.log('Seeded appointments:', appointments.map((a) => a.appointmentNo).join(', '));
  } finally {
    await mongoose.connection.close();
  }
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
