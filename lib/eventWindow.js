// Guest-count-driven event window: setup + serve time and crew size.
export function computeWindow(guestCount) {
  const count = Number(guestCount) || 0;
  if (count >= 50) {
    return { setupMins: 60, serveMins: 120, totalMins: 180, crew: 2 };
  }
  // <30 defaults to the 30-49 window
  return { setupMins: 60, serveMins: 60, totalMins: 120, crew: 2 };
}

// Converts a 12h label ("2:00 PM") from the public quote builder into 24h "HH:MM".
export function parsePreferredTime(label) {
  if (!label) return '';
  const m = String(label).trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return '';
  let h = parseInt(m[1], 10);
  const min = m[2];
  const period = m[3].toUpperCase();
  if (period === 'PM' && h !== 12) h += 12;
  if (period === 'AM' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${min}`;
}
