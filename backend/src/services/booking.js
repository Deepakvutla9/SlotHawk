/**
 * Booking service — decides whether to rebook and executes it.
 */

import { supabase } from '../config/supabase.js';
import { bookSlot } from './scraper.js';
import { sendRebookingNotifications } from './notifications.js';
import { logger } from '../config/logger.js';

/**
 * Given a candidate slot and user context, determine if it's worth rebooking,
 * execute the rebook, persist to DB, and send notifications.
 */
export async function attemptRebook({ userId, userEmail, candidateSlot, currentAppointment, preferences }) {
  const currentDate = currentAppointment ? new Date(currentAppointment.appointment_date) : null;
  const candidateDate = new Date(candidateSlot.date);

  // Check improvement threshold
  if (currentDate) {
    const daysImprovement = Math.round((currentDate - candidateDate) / (1000 * 60 * 60 * 24));
    if (daysImprovement < preferences.min_improvement_days) {
      logger.info('Slot not good enough', { daysImprovement, required: preferences.min_improvement_days });
      return { rebooked: false, reason: 'below_threshold' };
    }
  }

  // Check preferred days filter
  if (preferences.preferred_days?.length > 0) {
    const dayName = new Date(candidateSlot.date).toLocaleDateString('en-US', { weekday: 'long' });
    if (!preferences.preferred_days.includes(dayName)) {
      return { rebooked: false, reason: 'wrong_day' };
    }
  }

  // Check preferred time window
  if (preferences.preferred_time_start && preferences.preferred_time_end) {
    const slotTime = candidateSlot.time;
    if (slotTime < preferences.preferred_time_start || slotTime > preferences.preferred_time_end) {
      return { rebooked: false, reason: 'wrong_time' };
    }
  }

  // Fetch user profile for booking form
  const { data: userData } = await supabase.auth.admin.getUserById(userId);
  const userMeta = userData?.user?.user_metadata || {};

  // Execute booking on PennDOT
  const bookResult = await bookSlot({
    slot: candidateSlot,
    userInfo: {
      firstName: userMeta.first_name,
      lastName: userMeta.last_name,
      email: userEmail,
      phone: preferences.phone,
      serviceType: preferences.service_type,
      licenseNumber: userMeta.license_number,
      dob: userMeta.dob,
    },
  });

  if (!bookResult.success) {
    logger.error('Rebook failed', { userId, error: bookResult.error });
    return { rebooked: false, reason: 'booking_failed', error: bookResult.error };
  }

  // Mark old appointment superseded
  if (currentAppointment) {
    await supabase.from('appointments')
      .update({ status: 'SUPERSEDED' })
      .eq('id', currentAppointment.id);
  }

  // Insert new appointment
  const { data: newAppt } = await supabase.from('appointments').insert({
    user_id: userId,
    appointment_date: candidateSlot.date,
    appointment_time: candidateSlot.time,
    location_name: candidateSlot.location,
    confirmation_number: bookResult.confirmationNumber,
    service_type: preferences.service_type,
    status: 'ACTIVE',
    booked_via: 'AUTO',
  }).select().single();

  // Record history
  const daysImprovement = currentDate
    ? Math.round((currentDate - candidateDate) / (1000 * 60 * 60 * 24))
    : null;

  await supabase.from('booking_history').insert({
    user_id: userId,
    old_appointment_id: currentAppointment?.id || null,
    new_appointment_id: newAppt?.id || null,
    old_date: currentAppointment?.appointment_date || null,
    old_time: currentAppointment?.appointment_time || null,
    old_location: currentAppointment?.location_name || null,
    new_date: candidateSlot.date,
    new_time: candidateSlot.time,
    new_location: candidateSlot.location,
    days_improvement: daysImprovement,
    trigger_reason: 'BETTER_SLOT_FOUND',
  });

  // Send notifications
  const notifResult = await sendRebookingNotifications({
    userId,
    userEmail,
    phone: preferences.phone,
    oldSlot: currentAppointment
      ? { date: currentAppointment.appointment_date, time: currentAppointment.appointment_time, location: currentAppointment.location_name }
      : null,
    newSlot: candidateSlot,
  });

  // Update notification flags on history
  await supabase.from('booking_history')
    .update({ notification_sms_sent: notifResult.sms, notification_email_sent: notifResult.email })
    .eq('new_appointment_id', newAppt?.id);

  logger.info('Rebook complete', { userId, confirmationNumber: bookResult.confirmationNumber });

  return {
    rebooked: true,
    confirmationNumber: bookResult.confirmationNumber,
    newSlot: candidateSlot,
    daysImprovement,
  };
}
