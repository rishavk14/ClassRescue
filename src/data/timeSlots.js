/**
 * Consistent time-slot definitions for ClassRescue.
 * All times use 24-hour HH:MM strings so comparisons and overlap checks are exact.
 */

export const DAY_INFO = {
  label: 'Today',
  dateLabel: 'SY Computer Department',
  academicYear: 'Competition Dataset • 10:00 – 13:00',
  startTime: '10:00',
  endTime: '13:00',
  lunchBreak: null,
};

export const TIME_SLOTS = [
  { id: 'S1', start: '10:00', end: '11:00', label: '10:00 – 11:00', short: '10–11' },
  { id: 'S2', start: '11:00', end: '12:00', label: '11:00 – 12:00', short: '11–12' },
  { id: 'S3', start: '12:00', end: '13:00', label: '12:00 – 13:00', short: '12–1' },
];

export function getSlotById(id) {
  return TIME_SLOTS.find((slot) => slot.id === id) || null;
}

export function getSlotsInWindow(start, end) {
  return TIME_SLOTS.filter((slot) => slot.start >= start && slot.end <= end);
}
