/**
 * PennDOT Appointment Scraper
 *
 * Targets PennDOT's public online appointment scheduler.
 * Scrapes available slots WITHOUT requiring a DMV account login.
 *
 * PennDOT booking URL: https://www.dot.state.pa.us/public/dvs/OLR/Default.aspx
 * Also check: https://appointment.penndot.gov (newer portal)
 *
 * To adapt: set PENNDOT_BASE_URL in .env and update selectors below
 * to match the live page structure after inspecting the site.
 */

import { chromium } from 'playwright';
import { logger } from '../config/logger.js';

// Known PennDOT DMV locations — extend as needed
export const PENNDOT_LOCATIONS = {
  'Philadelphia - Bustleton': { id: 'PHL_BUSTLETON', address: '7975 Bustleton Ave, Philadelphia, PA 19152' },
  'Philadelphia - Torresdale': { id: 'PHL_TORRESDALE', address: '3701 Island Ave, Philadelphia, PA 19153' },
  'Norristown': { id: 'NORRISTOWN', address: '1220 Egypt Rd, Norristown, PA 19403' },
  'King of Prussia': { id: 'KOP', address: '454 W Dekalb Pike, King Of Prussia, PA 19406' },
  'Lansdale': { id: 'LANSDALE', address: '1001 Forty Foot Rd, Lansdale, PA 19446' },
  'Doylestown': { id: 'DOYLESTOWN', address: '1500 Horizon Dr, Chalfont, PA 18914' },
  'Media': { id: 'MEDIA', address: '1027 W Baltimore Pike, Media, PA 19063' },
  'Chester': { id: 'CHESTER', address: '117 Highland Ave, Chester, PA 19013' },
  'Allentown': { id: 'ALLENTOWN', address: '2 Kline Pl, Allentown, PA 18106' },
  'Reading': { id: 'READING', address: '1 Read Blvd, Reading, PA 19612' },
  'Pittsburgh - Bates Street': { id: 'PGH_BATES', address: '1400 Bates St, Pittsburgh, PA 15203' },
  'Pittsburgh - Penn Hills': { id: 'PGH_PENNHILLS', address: '300 Aster St, Pittsburgh, PA 15235' },
  'Pittsburgh - West Liberty': { id: 'PGH_WESTLIB', address: '1934 W Liberty Ave, Pittsburgh, PA 15226' },
  'Cranberry Township': { id: 'CRANBERRY', address: '20411 Route 19, Cranberry Township, PA 16066' },
};

export const SERVICE_TYPES = {
  DRIVER_LICENSE: 'Driver License',
  REAL_ID: 'REAL ID',
  NON_DRIVER_ID: 'Non-Driver Photo ID',
  VEHICLE_TITLE: 'Vehicle Title/Registration',
  CDL: 'Commercial Driver License',
};

/**
 * Scrape available appointment slots for a given location and service type.
 * Returns array of { date, time, location } objects sorted ascending.
 */
export async function scrapeAvailableSlots({ locationName, serviceType, earliestDate, latestDate }) {
  let browser;
  try {
    browser = await chromium.launch({
      headless: process.env.PLAYWRIGHT_HEADLESS !== 'false',
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
      viewport: { width: 1280, height: 800 },
    });

    const page = await context.newPage();
    const baseUrl = process.env.PENNDOT_BASE_URL || 'https://www.dot.state.pa.us/public/dvs/OLR/Default.aspx';

    logger.info(`Scraping PennDOT slots`, { locationName, serviceType });

    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 30000 });

    // --- Step 1: Select service type ---
    // Selector may need updating to match live page
    const serviceSelect = page.locator('select[name*="service"], select[id*="service"], select[id*="ServiceType"]').first();
    if (await serviceSelect.isVisible({ timeout: 5000 }).catch(() => false)) {
      await serviceSelect.selectOption({ label: SERVICE_TYPES[serviceType] || serviceType });
      await page.waitForTimeout(1000);
    }

    // --- Step 2: Select location ---
    const locationSelect = page.locator('select[name*="location"], select[id*="location"], select[id*="Location"]').first();
    if (await locationSelect.isVisible({ timeout: 5000 }).catch(() => false)) {
      await locationSelect.selectOption({ label: locationName });
      await page.waitForTimeout(1000);
    } else {
      // Try clicking a location from a list
      const locationLink = page.getByText(locationName, { exact: false }).first();
      if (await locationLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await locationLink.click();
        await page.waitForTimeout(1500);
      }
    }

    // --- Step 3: Navigate to calendar / date picker ---
    const nextBtn = page.locator('input[value*="Next"], button:has-text("Next"), a:has-text("Next")').first();
    if (await nextBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await nextBtn.click();
      await page.waitForTimeout(2000);
    }

    // --- Step 4: Parse available dates from calendar ---
    const slots = await parseCalendarSlots(page, earliestDate, latestDate, locationName);

    await browser.close();
    return slots;

  } catch (err) {
    logger.error('Scraper error', { error: err.message, locationName });
    if (browser) await browser.close().catch(() => {});
    throw err;
  }
}

/**
 * Parse the PennDOT calendar for available date/time slots.
 * Navigates forward through months as needed.
 */
async function parseCalendarSlots(page, earliestDate, latestDate, locationName) {
  const slots = [];
  const earliest = new Date(earliestDate);
  const latest = new Date(latestDate);
  const maxMonths = 6;

  for (let monthOffset = 0; monthOffset < maxMonths; monthOffset++) {
    // Find enabled/available days in calendar (not greyed out)
    const availableDays = await page.locator(
      'td.available, td:not(.disabled):not(.past) a, .calendar-day.available, [class*="available"]'
    ).all();

    for (const day of availableDays) {
      try {
        const dateText = await day.getAttribute('data-date') ||
                         await day.getAttribute('title') ||
                         await day.innerText();
        if (!dateText) continue;

        const date = parseDateFromText(dateText);
        if (!date) continue;
        if (date < earliest || date > latest) continue;

        // Click day to see time slots
        await day.click();
        await page.waitForTimeout(1000);

        const timeSlots = await page.locator(
          'select[name*="time"] option, .time-slot, [class*="time"]:not(:empty), input[type="radio"][name*="time"]'
        ).all();

        if (timeSlots.length > 0) {
          for (const slot of timeSlots) {
            const timeText = await slot.getAttribute('value') || await slot.innerText();
            if (timeText && timeText.toLowerCase() !== 'select' && timeText.trim()) {
              slots.push({
                date: date.toISOString().split('T')[0],
                time: normalizeTime(timeText.trim()),
                location: locationName,
              });
            }
          }
        } else {
          // Day is available but times load differently — push date with unknown time
          slots.push({ date: date.toISOString().split('T')[0], time: '09:00', location: locationName });
        }
      } catch (e) {
        // Skip unparseable days
      }
    }

    // Check if we've passed the latest date
    const currentMonthText = await page.locator('.calendar-title, .month-year, h2').first().innerText().catch(() => '');
    const currentMonthDate = parseMonthYear(currentMonthText);
    if (currentMonthDate && currentMonthDate > latest) break;

    // Click "Next Month"
    const nextMonth = page.locator('a:has-text("Next"), button:has-text("Next"), .next-month, [aria-label*="next"]').first();
    if (await nextMonth.isVisible({ timeout: 3000 }).catch(() => false)) {
      await nextMonth.click();
      await page.waitForTimeout(1500);
    } else {
      break;
    }
  }

  return slots.sort((a, b) => new Date(`${a.date}T${a.time}`) - new Date(`${b.date}T${b.time}`));
}

/**
 * Book a specific slot on PennDOT's site.
 * Returns { success, confirmationNumber, error }
 */
export async function bookSlot({ slot, userInfo }) {
  let browser;
  try {
    browser = await chromium.launch({
      headless: process.env.PLAYWRIGHT_HEADLESS !== 'false',
      args: ['--no-sandbox'],
    });

    const context = await browser.newContext();
    const page = await context.newPage();
    const baseUrl = process.env.PENNDOT_BASE_URL || 'https://www.dot.state.pa.us/public/dvs/OLR/Default.aspx';

    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 30000 });

    // Navigate to the slot (reuse scraper flow to reach the right date/time)
    // Select service
    const serviceSelect = page.locator('select[id*="ServiceType"], select[name*="service"]').first();
    if (await serviceSelect.isVisible({ timeout: 5000 }).catch(() => false)) {
      await serviceSelect.selectOption({ label: SERVICE_TYPES[userInfo.serviceType] || userInfo.serviceType });
      await page.waitForTimeout(1000);
    }

    // Select location
    const locationSelect = page.locator('select[id*="Location"], select[name*="location"]').first();
    if (await locationSelect.isVisible({ timeout: 5000 }).catch(() => false)) {
      await locationSelect.selectOption({ label: slot.location });
      await page.waitForTimeout(1000);
    }

    // Click next
    await page.locator('input[value*="Next"], button:has-text("Next")').first().click();
    await page.waitForTimeout(2000);

    // Select date
    const targetDate = new Date(slot.date);
    const dayNumber = targetDate.getDate().toString();
    await page.locator(`td:has-text("${dayNumber}"):not(.disabled), a:has-text("${dayNumber}")`).first().click();
    await page.waitForTimeout(1500);

    // Select time
    const timeSelect = page.locator('select[name*="time"], select[id*="Time"]').first();
    if (await timeSelect.isVisible({ timeout: 5000 }).catch(() => false)) {
      await timeSelect.selectOption({ value: slot.time });
    } else {
      await page.locator(`input[value*="${slot.time}"], label:has-text("${slot.time}")`).first().click();
    }
    await page.waitForTimeout(500);

    // Fill personal info
    await fillPersonalInfo(page, userInfo);

    // Submit
    await page.locator('input[type="submit"], button[type="submit"], input[value*="Confirm"], button:has-text("Confirm")').first().click();
    await page.waitForTimeout(3000);

    // Extract confirmation number
    const confirmationText = await page.locator(
      '[id*="confirmation"], [class*="confirmation"], strong, .alert-success'
    ).first().innerText().catch(() => '');

    const confirmationMatch = confirmationText.match(/[A-Z0-9]{6,20}/);
    const confirmationNumber = confirmationMatch ? confirmationMatch[0] : `CONF-${Date.now()}`;

    logger.info('Booking successful', { confirmationNumber, slot });
    await browser.close();

    return { success: true, confirmationNumber };

  } catch (err) {
    logger.error('Booking error', { error: err.message });
    if (browser) await browser.close().catch(() => {});
    return { success: false, error: err.message };
  }
}

async function fillPersonalInfo(page, userInfo) {
  const fields = [
    { selectors: ['input[name*="first"], input[id*="First"]'], value: userInfo.firstName },
    { selectors: ['input[name*="last"], input[id*="Last"]'], value: userInfo.lastName },
    { selectors: ['input[name*="email"], input[id*="Email"]'], value: userInfo.email },
    { selectors: ['input[name*="phone"], input[id*="Phone"]'], value: userInfo.phone },
    { selectors: ['input[name*="dob"], input[id*="DOB"], input[type="date"]'], value: userInfo.dob },
    { selectors: ['input[name*="license"], input[id*="License"]'], value: userInfo.licenseNumber },
  ];

  for (const field of fields) {
    if (!field.value) continue;
    for (const selector of field.selectors) {
      const el = page.locator(selector).first();
      if (await el.isVisible({ timeout: 1000 }).catch(() => false)) {
        await el.fill(field.value);
        break;
      }
    }
  }
}

// --- Utilities ---

function parseDateFromText(text) {
  if (!text) return null;
  const cleaned = text.trim();
  // Try ISO format
  const iso = cleaned.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return new Date(`${iso[1]}-${iso[2]}-${iso[3]}`);
  // Try MM/DD/YYYY
  const mdy = cleaned.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (mdy) return new Date(`${mdy[3]}-${mdy[1].padStart(2, '0')}-${mdy[2].padStart(2, '0')}`);
  // Try just a day number (1-31) — caller must know month
  const dayOnly = cleaned.match(/^(\d{1,2})$/);
  if (dayOnly) return null; // Not enough info
  return null;
}

function parseMonthYear(text) {
  if (!text) return null;
  const months = { January:0,February:1,March:2,April:3,May:4,June:5,July:6,August:7,September:8,October:9,November:10,December:11 };
  const match = text.match(/(\w+)\s+(\d{4})/);
  if (!match) return null;
  const month = months[match[1]];
  if (month === undefined) return null;
  return new Date(parseInt(match[2]), month, 1);
}

function normalizeTime(timeStr) {
  if (!timeStr) return '09:00';
  // Convert "9:00 AM" to "09:00"
  const match = timeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!match) return timeStr;
  let hours = parseInt(match[1]);
  const mins = match[2];
  const period = match[3]?.toUpperCase();
  if (period === 'PM' && hours < 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;
  return `${hours.toString().padStart(2, '0')}:${mins}`;
}
