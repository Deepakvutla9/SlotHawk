import { Router } from 'express';
import { PENNDOT_LOCATIONS, SERVICE_TYPES } from '../services/scraper.js';

const router = Router();

router.get('/', (_req, res) => {
  const locations = Object.entries(PENNDOT_LOCATIONS).map(([name, info]) => ({
    name,
    address: info.address,
    id: info.id,
  }));
  res.json({ locations });
});

router.get('/service-types', (_req, res) => {
  const types = Object.entries(SERVICE_TYPES).map(([key, label]) => ({ key, label }));
  res.json({ serviceTypes: types });
});

export default router;
