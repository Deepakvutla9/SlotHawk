/**
 * 24/7 Monitor Service
 *
 * Runs as a persistent Node process (separate from the API server).
 * Uses node-cron to check each active user's preferred PennDOT locations
 * at configurable intervals, and triggers rebooking when better slots appear.
 */

import cron from 'node-cron';
import { supabase } from '../config/supabase.js';
import { scrapeAvailableSlots } from './scraper.js';
import { attemptRebook } from './booking.js';
import { logger } from '../config/logger.js';
import dotenv from 'dotenv';
dotenv.config();

const INTERVAL_MINUTES = parseInt(process.env.MONITOR_INTERVAL_MINUTES || '15');

async function runMonitorCycle() {
  logger.info('Monitor cycle starting');

  // Fetch all users with monitoring active
  const { data: activePrefs, error } = await supabase
    .from('user_preferences')
    .select(`
      *,
      user_subscriptions(monitor_interval_minutes)
    `)
    .eq('monitoring_active', true);

  if (error) {
    logger.error('Failed to fetch active preferences', { error: error.message });
    return;
  }

  logger.info(`Checking ${activePrefs.length} active user(s)`);

  // Process users in parallel (cap at 5 concurrent to avoid overloading PennDOT)
  const chunks = chunkArray(activePrefs, 5);
  for (const chunk of chunks) {
    await Promise.allSettled(chunk.map(prefs => checkUser(prefs)));
  }

  logger.info('Monitor cycle complete');
}

async function checkUser(prefs) {
  const userId = prefs.user_id;

  try {
    // Get user's current active appointment
    const { data: currentAppt } = await supabase
      .from('appointments')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'ACTIVE')
      .order('appointment_date', { ascending: true })
      .limit(1)
      .single();

    // Get user email
    const { data: userData } = await supabase.auth.admin.getUserById(userId);
    const userEmail = userData?.user?.email;

    let bestSlot = null;
    let locationsChecked = [];

    // Check each preferred location
    for (const locationName of prefs.preferred_locations) {
      try {
        locationsChecked.push(locationName);

        const slots = await scrapeAvailableSlots({
          locationName,
          serviceType: prefs.service_type,
          earliestDate: prefs.earliest_date,
          latestDate: prefs.latest_date,
        });

        if (slots.length === 0) continue;

        // Pick earliest slot from this location
        const earliest = slots[0];

        // Is this better than current best?
        if (!bestSlot || new Date(earliest.date) < new Date(bestSlot.date)) {
          bestSlot = earliest;
        }
      } catch (err) {
        logger.warn(`Scrape failed for location`, { locationName, userId, error: err.message });
      }
    }

    let actionTaken = 'NONE';
    let rebookResult = null;

    if (bestSlot) {
      rebookResult = await attemptRebook({
        userId,
        userEmail,
        candidateSlot: bestSlot,
        currentAppointment: currentAppt || null,
        preferences: prefs,
      });

      if (rebookResult.rebooked) actionTaken = 'REBOOKED';
    }

    // Log this monitor run
    await supabase.from('monitor_log').insert({
      user_id: userId,
      locations_checked: locationsChecked,
      slots_found: bestSlot ? 1 : 0,
      best_slot_date: bestSlot?.date || null,
      action_taken: actionTaken,
    });

  } catch (err) {
    logger.error('Error checking user', { userId, error: err.message });
    await supabase.from('monitor_log').insert({
      user_id: userId,
      locations_checked: [],
      slots_found: 0,
      action_taken: 'ERROR',
      error_message: err.message,
    });
  }
}

function chunkArray(arr, size) {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) chunks.push(arr.slice(i, i + size));
  return chunks;
}

// Schedule the cron job
const cronExpression = `*/${INTERVAL_MINUTES} * * * *`;
logger.info(`Monitor scheduled: every ${INTERVAL_MINUTES} minutes`);

cron.schedule(cronExpression, runMonitorCycle);

// Run immediately on startup
runMonitorCycle();
