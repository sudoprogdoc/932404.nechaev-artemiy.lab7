const express = require('express');
const db = require('./db');

const app = express();
app.use(express.json());


function getAllTickets(eventId) {
  if (eventId) {
    return db.prepare('SELECT * FROM tickets WHERE event_id = ?').all(eventId);
  }
  return db.prepare('SELECT * FROM tickets').all();
}

function getTicketById(id) {
  return db.prepare('SELECT * FROM tickets WHERE id = ?').get(id);
}

function createTicket({ event_id, type, price, remaining }) {
  const stmt = db.prepare(
    'INSERT INTO tickets (event_id, type, price, remaining) VALUES (?, ?, ?, ?)'
  );
  const result = stmt.run(event_id, type, price, remaining);
  return getTicketById(result.lastInsertRowid);
}

function deleteTicket(id) {
  const stmt = db.prepare('DELETE FROM tickets WHERE id = ?');
  const result = stmt.run(id);
  return result.changes > 0;
}


function purchaseTicket(ticketId, quantity = 1) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const ticket = db
      .prepare('SELECT remaining FROM tickets WHERE id = ?')
      .get(ticketId);
    if (!ticket) throw new Error('TICKET_NOT_FOUND');

    const result = db
      .prepare(
        'UPDATE tickets SET remaining = remaining - ? WHERE id = ? AND remaining >= ?'
      )
      .run(quantity, ticketId, quantity);

    if (result.changes === 0) throw new Error('NOT_ENOUGH_TICKETS');

    const updated = db
      .prepare('SELECT remaining FROM tickets WHERE id = ?')
      .get(ticketId);

    db.exec('COMMIT');
    return { success: true, remaining: updated.remaining };
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch (_) {}
    throw err;
  }
}


app.get('/api/tickets', (req, res) => {
  try {
    const eventId = req.query.event_id ? Number(req.query.event_id) : null;
    const tickets = getAllTickets(eventId);
    res.json(tickets);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


app.get('/api/tickets/:id', (req, res) => {
  const ticket = getTicketById(Number(req.params.id));
  if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
  res.json(ticket);
});


app.post('/api/tickets', (req, res) => {
  const { event_id, type, price, remaining } = req.body;
  if (!event_id || !type || price == null || remaining == null) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  try {
    const ticket = createTicket({ event_id, type, price, remaining });
    res.status(201).json(ticket);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});


app.post('/api/tickets/:id/purchase', (req, res) => {
  const ticketId = Number(req.params.id);
  const quantity = Number(req.body.quantity) || 1;

  try {
    const result = purchaseTicket(ticketId, quantity);
    res.json(result);
  } catch (err) {
    if (err.message === 'NOT_ENOUGH_TICKETS') {
      return res.status(400).json({ error: 'Not enough tickets remaining' });
    }
    if (err.message === 'TICKET_NOT_FOUND') {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    res.status(500).json({ error: err.message });
  }
});


app.delete('/api/tickets/:id', (req, res) => {
  const deleted = deleteTicket(Number(req.params.id));
  if (!deleted) return res.status(404).json({ error: 'Ticket not found' });
  res.status(204).send();
});

app.listen(3000, () => console.log('Server on http://localhost:3000'));