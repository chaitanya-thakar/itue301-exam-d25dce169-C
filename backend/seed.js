require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const User = require('./models/User');
const Doctor = require('./models/Doctor');
const Appointment = require('./models/Appointment');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/medislot_exam';

const DOCTOR_IDS = {
  aarti: new mongoose.Types.ObjectId('66f000000000000000000101'),
  rohan: new mongoose.Types.ObjectId('66f000000000000000000102'),
  priya: new mongoose.Types.ObjectId('66f000000000000000000103'),
  vikram: new mongoose.Types.ObjectId('66f000000000000000000104'),
};

async function seed() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log(`Connected to MongoDB: ${MONGO_URI}`);

    await Promise.all([
      Appointment.deleteMany({}),
      Doctor.deleteMany({}),
      User.deleteMany({}),
    ]);

    const [
      patientPassword,
      aartiPassword,
      rohanPassword,
      priyaPassword,
      vikramPassword,
    ] = await Promise.all([
      bcrypt.hash('Patient@123', 10),
      bcrypt.hash('Doctor@123', 10),
      bcrypt.hash('Rohan@123', 10),
      bcrypt.hash('Priya@123', 10),
      bcrypt.hash('Vikram@123', 10),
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
        password: aartiPassword,
        phone: '9876501234',
        role: 'doctor',
      },
      {
        name: 'Dr. Rohan Patel',
        email: 'rohan.patel@medislot.com',
        password: rohanPassword,
        phone: '9876501235',
        role: 'doctor',
      },
      {
        name: 'Dr. Priya Shah',
        email: 'priya.shah@medislot.com',
        password: priyaPassword,
        phone: '9876501236',
        role: 'doctor',
      },
      {
        name: 'Dr. Vikram Joshi',
        email: 'vikram.joshi@medislot.com',
        password: vikramPassword,
        phone: '9876501237',
        role: 'doctor',
      },
    ]);

    const [patientUser, aartiUser, rohanUser, priyaUser, vikramUser] = users;

    const doctors = await Doctor.insertMany([
      {
        _id: DOCTOR_IDS.aarti,
        name: 'Dr. Aarti Mehta',
        specialization: 'Cardiology',
        consultationFee: 800,
        isAvailable: true,
        userId: aartiUser._id,
      },
      {
        _id: DOCTOR_IDS.rohan,
        name: 'Dr. Rohan Patel',
        specialization: 'Orthopedics',
        consultationFee: 600,
        isAvailable: true,
        userId: rohanUser._id,
      },
      {
        _id: DOCTOR_IDS.priya,
        name: 'Dr. Priya Shah',
        specialization: 'Dermatology',
        consultationFee: 500,
        isAvailable: true,
        userId: priyaUser._id,
      },
      {
        _id: DOCTOR_IDS.vikram,
        name: 'Dr. Vikram Joshi',
        specialization: 'Neurology',
        consultationFee: 1200,
        isAvailable: false,
        userId: vikramUser._id,
      },
    ]);

    const [aarti, rohan, priya] = doctors;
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
        paymentStatus: 'paid',
        paymentMethod: 'upi',
        transactionId: 'TXN2026001',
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
        paymentStatus: 'paid',
        paymentMethod: 'card',
        transactionId: 'TXN2026002',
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
        paymentStatus: 'pending',
      },
      {
        appointmentNo: 'MS20260004',
        patientId: patientUser._id,
        doctorId: aarti._id,
        date: futureDate,
        timeSlot: '12:00',
        visitType: 'in-person',
        fee: 800,
        status: 'booked',
        paymentStatus: 'pending',
      },
      {
        appointmentNo: 'MS20260005',
        patientId: patientUser._id,
        doctorId: aarti._id,
        date: futureDate,
        timeSlot: '12:30',
        visitType: 'video',
        fee: 640,
        status: 'checked-in',
        paymentStatus: 'paid',
        paymentMethod: 'card',
        transactionId: 'TXN2026005',
      },
    ]);

    console.log('Seeded doctors:', doctors.map((d) => `${d.name} (${d._id})`).join(', '));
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
