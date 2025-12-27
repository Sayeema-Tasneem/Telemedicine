import cors from 'cors';
import express from 'express';

const app = express();
app.use(cors());
app.use(express.json());

const { PORT = 4000 } = process.env;

// In-memory bookings store
// Each booking: { id, doctorId, doctorName, date: 'YYYY-MM-DD', slot: 'HH:MM', status }
// Note: For demo purposes only. For production, persist to a DB.
const bookings = [];

// Utility: format Date object to YYYY-MM-DD in local time
function toDateKey(d) {
  const dt = new Date(d);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Health endpoint (no env exposure)
app.get('/health', (req, res) => {
  res.json({ ok: true });
});

// Get booked slots for a doctor on a given date
// GET /bookings/slots?doctorId=123&date=YYYY-MM-DD
app.get('/bookings/slots', (req, res) => {
  const doctorId = Number(req.query.doctorId);
  const date = String(req.query.date || '').trim();
  if (!doctorId || !date) {
    return res.status(400).json({ ok: false, error: 'missing-params' });
  }
  const slots = bookings
    .filter(b => b.doctorId === doctorId && b.date === date && b.status !== 'Cancelled')
    .map(b => b.slot);
  res.json({ ok: true, slots });
});

// Create a booking (conflict-safe)
// POST /bookings { doctorId, doctorName, date: 'YYYY-MM-DD', slot: 'HH:MM', status, patientName, patientPhone }
app.post('/bookings', (req, res) => {
  const {
    doctorId,
    doctorName,
    date,
    slot,
    status = 'Scheduled',
    patientName,
    patientPhone,
  } = req.body || {};

  if (!doctorId || !doctorName || !date || !slot || !patientName) {
    return res.status(400).json({ ok: false, error: 'missing-fields' });
  }

  // Conflict check: same doctorId + date + slot with non-cancelled status
  const conflict = bookings.find(
    b => b.doctorId === Number(doctorId) && b.date === String(date) && b.slot === String(slot) && b.status !== 'Cancelled'
  );
  if (conflict) {
    return res.status(409).json({ ok: false, error: 'slot-taken' });
  }

  const id = Date.now();
  bookings.push({ id, doctorId: Number(doctorId), doctorName, date: String(date), slot: String(slot), status, patientName, patientPhone });
  res.status(201).json({ ok: true, id });
});

// Update booking status (e.g., Cancelled)
// POST /bookings/:id/status { status }
app.post('/bookings/:id/status', (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};
  if (!id || !status) return res.status(400).json({ ok: false, error: 'missing-fields' });
  const idx = bookings.findIndex(b => b.id === id);
  if (idx === -1) return res.status(404).json({ ok: false, error: 'not-found' });
  bookings[idx].status = status;
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
