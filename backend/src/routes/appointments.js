import { Router } from 'express';
import { supabase } from '../config/supabase.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// Get current active appointment
router.get('/current', requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from('appointments')
    .select('*')
    .eq('user_id', req.user.id)
    .eq('status', 'ACTIVE')
    .order('appointment_date', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) return res.status(500).json({ error: error.message });
  res.json({ appointment: data });
});

// Manually enter an existing appointment
router.post('/', requireAuth, async (req, res) => {
  const { appointment_date, appointment_time, location_name, location_address, confirmation_number, service_type } = req.body;

  if (!appointment_date || !appointment_time || !location_name || !service_type) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  // Supersede any existing active appointment
  await supabase
    .from('appointments')
    .update({ status: 'SUPERSEDED' })
    .eq('user_id', req.user.id)
    .eq('status', 'ACTIVE');

  const { data, error } = await supabase
    .from('appointments')
    .insert({
      user_id: req.user.id,
      appointment_date,
      appointment_time,
      location_name,
      location_address,
      confirmation_number,
      service_type,
      status: 'ACTIVE',
      booked_via: 'MANUAL',
    })
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json({ appointment: data });
});

// Cancel current appointment
router.delete('/current', requireAuth, async (req, res) => {
  const { error } = await supabase
    .from('appointments')
    .update({ status: 'CANCELLED' })
    .eq('user_id', req.user.id)
    .eq('status', 'ACTIVE');

  if (error) return res.status(500).json({ error: error.message });
  res.json({ success: true });
});

export default router;
