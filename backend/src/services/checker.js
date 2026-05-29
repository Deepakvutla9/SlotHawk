/**
 * Core per-user check logic — shared by the monitor cron and the API trigger.
 */

import { supabase } from '../config/supabase.js';
import { scrapeAvailableSlots } from './scraper.js';
import { attemptRebook } from './booking.js';
import { logger } from '../config/logger.js';

export async function checkUserById(userId) {
  const { data: prefs, error } = await supabase
    .from('user_preferences')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (error || !prefs) {
    logger.warn('checkUserById: prefs not found', { userId });
    return;
  }

  await checkUser(prefs);
}

export async function checkUser(prefs) {
  const userId = prefs.user_id;

  try {
    // Get user's current active appointment (may be null — that's fine, we'll book the first available)
    const { data: currentAppt } = await supabase
      .from('appointments')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'ACTIVE')
      .order('appointment_date', { ascending: true })
      .limit(1)
      .maybeSingle();

    // Get user email
    const { data: userData } = await supabase.auth.admin.getUserById(userId);
    const userEmail = userData?.user?.email;

    let bestSlot = null;
    const locationsChecked = [];

    // Check each preferred location, find absolute earliest across all of them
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

        const earliest = slots[0];
        if (!bestSlot || new Date(earliest.date) < new Date(bestSlot.date)) {
          bestSlot = earliest;
        }
      } catch (err) {
        logger.warn('Scrape failed for location', { locationName, userId, error: err.message });
      }
    }

    let actionTaken = 'NONE';

    if (bestSlot) {
      // If no current appointment → book immediately (no threshold check)
      // If current appointment exists → only rebook if meaningfully better
      const result = await attemptRebook({
        userId,
        userEmail,
        candidateSlot: bestSlot,
        currentAppointment: currentAppt || null,
        preferences: prefs,
      });

      if (result.rebooked) actionTaken = 'REBOOKED';
    }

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
