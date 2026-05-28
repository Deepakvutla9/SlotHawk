import { Router } from 'express';
import { supabase } from '../config/supabase.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit || '20'), 100);
  const offset = parseInt(req.query.offset || '0');

  const { data, error, count } = await supabase
    .from('booking_history')
    .select('*', { count: 'exact' })
    .eq('user_id', req.user.id)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) return res.status(500).json({ error: error.message });
  res.json({ history: data, total: count });
});

router.get('/monitor-log', requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from('monitor_log')
    .select('*')
    .eq('user_id', req.user.id)
    .order('checked_at', { ascending: false })
    .limit(50);

  if (error) return res.status(500).json({ error: error.message });
  res.json({ log: data });
});

export default router;
