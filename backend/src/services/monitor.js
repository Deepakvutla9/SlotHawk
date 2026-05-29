/**
 * 24/7 Monitor Service — runs as a standalone process via `npm run monitor`
 * Schedules per-user checks on a cron interval.
 */

import cron from 'node-cron';
import { supabase } from '../config/supabase.js';
import { checkUser } from './checker.js';
import { logger } from '../config/logger.js';
import dotenv from 'dotenv';
dotenv.config();

const INTERVAL_MINUTES = parseInt(process.env.MONITOR_INTERVAL_MINUTES || '15');

async function runMonitorCycle() {
  logger.info('Monitor cycle starting');

  const { data: activePrefs, error } = await supabase
    .from('user_preferences')
    .select('*')
    .eq('monitoring_active', true);

  if (error) {
    logger.error('Failed to fetch active preferences', { error: error.message });
    return;
  }

  logger.info(`Checking ${activePrefs.length} active user(s)`);

  // Process in chunks of 5 to avoid hammering PennDOT
  for (let i = 0; i < activePrefs.length; i += 5) {
    await Promise.allSettled(activePrefs.slice(i, i + 5).map(prefs => checkUser(prefs)));
  }

  logger.info('Monitor cycle complete');
}

const cronExpression = `*/${INTERVAL_MINUTES} * * * *`;
logger.info(`Monitor scheduled: every ${INTERVAL_MINUTES} minutes`);
cron.schedule(cronExpression, runMonitorCycle);

// Run once immediately on startup
runMonitorCycle();
