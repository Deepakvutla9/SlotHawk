import { Router } from 'express';
import { supabase } from '../config/supabase.js';
import { requireAuth } from '../middleware/auth.js';
import { checkUserById } from '../services/checker.js';

const router = Router();

router.get('/', requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from('user_preferences')
    .select('*')
    .eq('user_id', req.user.id)
    .single();

  if (error && error.code !== 'PGRST116') return res.status(500).json({ error: error.message });
  res.json({ preferences: data });
});

router.put('/', requireAuth, async (req, res) => {
  const {
    phone, service_type, preferred_locations, max_travel_miles,
    earliest_date, latest_date, preferred_days, preferred_time_start,
    preferred_time_end, min_improvement_days,
  } = req.body;

  if (!service_type || !preferred_locations?.length || !earliest_date || !latest_date) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  if (new Date(earliest_date) > new Date(latest_date)) {
    return res.status(400).json({ error: 'earliest_date must be before latest_date' });
  }

  const payload = {
    user_id: req.user.id,
    phone, service_type, preferred_locations, max_travel_miles,
    earliest_date, latest_date, preferred_days,
    preferred_time_start: preferred_time_start || '08:00',
    preferred_time_end: preferred_time_end || '17:00',
    min_improvement_days: min_improvement_days ?? 7,
  };

  const { data, error } = await supabase
    .from('user_preferences')
    .upsert(payload, { onConflict: 'user_id' })
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.json({ preferences: data });
});

// Toggle monitoring on/off
router.post('/monitoring', requireAuth, async (req, res) => {
  const { active } = req.body;
  if (typeof active !== 'boolean') {
    return res.status(400).json({ error: 'active must be boolean' });
  }

  // Ensure preferences exist before enabling
  if (active) {
    const { data: prefs } = await supabase
      .from('user_preferences')
      .select('id')
      .eq('user_id', req.user.id)
      .single();

    if (!prefs) {
      return res.status(400).json({ error: 'Set your preferences before enabling monitoring' });
    }
  }

  const { data, error } = await supabase
    .from('user_preferences')
    .update({ monitoring_active: active })
    .eq('user_id', req.user.id)
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });

  // Fire an immediate check in the background when monitoring is turned ON
  // so the first available slot gets booked right away without waiting 15 min
  if (active) {
    checkUserById(req.user.id).catch(() => {}); // non-blocking
  }

  res.json({ monitoring_active: data.monitoring_active });
});

export default router;
