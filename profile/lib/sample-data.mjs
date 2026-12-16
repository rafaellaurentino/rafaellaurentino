import { computeStreaks } from '../fetch.mjs';
import { hashSeed, mulberry32 } from './utils.mjs';

/**
 * Deterministic sample dataset used ONLY when profile/data/github.json is missing.
 * Every card displaying numbers from this object stamps a "Sample data" badge.
 */
export function buildSampleData(username = 'rafaellaurentino') {
  const rand = mulberry32(hashSeed(`sample-data:${username}`));

  // Build a 53-week calendar ending on a clean deterministic anchor date
  const endDate = new Date('2026-12-16T00:00:00Z');
  // Align start to the Sunday 52 weeks earlier
  const startDate = new Date(endDate);
  startDate.setUTCDate(startDate.getUTCDate() - 52 * 7 - endDate.getUTCDay());

  const weeks = [];
  let totalContributions = 0;

  // Deterministic sample streak window (19 days in autumn)
  const streakStartIdx = 34 * 7 + 1;
  const streakEndIdx = streakStartIdx + 18;
  // Deterministic active current streak (5 days ending on endDate)
  const totalDays = Math.floor((endDate - startDate) / 86400000) + 1;
  const currentStreakStart = totalDays - 5;

  let cur = new Date(startDate);
  let dayIndex = 0;
  let currentWeek = [];

  while (cur <= endDate) {
    const iso = cur.toISOString().slice(0, 10);
    const weekday = cur.getUTCDay();

    let count = 0;
    if (dayIndex >= streakStartIdx && dayIndex <= streakEndIdx) {
      count = 3 + Math.floor(rand() * 9);
    } else if (dayIndex >= currentStreakStart) {
      count = 2 + Math.floor(rand() * 6);
    } else {
      const r = rand();
      const activeBias = weekday === 0 || weekday === 6 ? 0.35 : 0.62;
      if (r < activeBias) {
        const mag = rand();
        if (mag < 0.45) count = 1 + Math.floor(rand() * 2);
        else if (mag < 0.78) count = 3 + Math.floor(rand() * 4);
        else if (mag < 0.94) count = 7 + Math.floor(rand() * 5);
        else count = 12 + Math.floor(rand() * 7);
      }
    }

    const level =
      count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : count <= 9 ? 3 : 4;

    totalContributions += count;
    currentWeek.push({ date: iso, count, level, weekday });

    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }

    cur.setUTCDate(cur.getUTCDate() + 1);
    dayIndex++;
  }
  if (currentWeek.length > 0) weeks.push(currentWeek);

  const streaks = computeStreaks(weeks);

  return {
    username,
    fetchedAt: null,
    isSample: true,
    stats: {
      commits: 412,
      prs: 24,
      issues: 14,
      stars: 19,
      repos: 16,
      followers: 28,
    },
    languages: [
      { name: 'Python', size: 540000, color: '#3572A5' },
      { name: 'SQL', size: 220000, color: '#e38c00' },
      { name: 'Dart', size: 130000, color: '#00B4AB' },
      { name: 'Shell', size: 70000, color: '#89e051' },
      { name: 'JavaScript', size: 40000, color: '#f1e05a' },
    ],
    calendar: {
      totalContributions,
      weeks,
    },
    streaks,
  };
}
