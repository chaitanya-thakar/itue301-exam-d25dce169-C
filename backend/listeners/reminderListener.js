const appointmentEvents = require('../events/appointmentEvents');

appointmentEvents.on('error', (err) => {
  console.error('[REMINDER] event error:', err);
});

appointmentEvents.on('appointment-booked', async (payload) => {
  try {
    console.log(
      `[REMINDER] start ${new Date().toISOString()} | ${payload.appointmentNo} | ${payload.doctorName} | ${payload.date} ${payload.timeSlot}`
    );
    await new Promise((resolve) => setTimeout(resolve, 2000));
    console.log(
      `[REMINDER] done ${new Date().toISOString()} | ${payload.appointmentNo}`
    );
  } catch (err) {
    console.error('[REMINDER] failed:', err);
  }
});
