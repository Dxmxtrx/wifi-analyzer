export const theme = {
  colors: {
    bg: '#090d16',
    surface: '#111827',
    surfaceAlt: '#162032',
    border: '#1f2937',
    text: '#f3f4f6',
    textMuted: '#94a3b8',
    primary: '#06b6d4',
    good: '#10b981',
    fair: '#f59e0b',
    poor: '#ef4444',
    purple: '#8b5cf6',
  },
};

export const getSignalColor = (dbm) => {
  if (dbm >= -60) return theme.colors.good;
  if (dbm >= -75) return theme.colors.fair;
  return theme.colors.poor;
};

export const dbmToPercent = (dbm) => {
  if (dbm <= -100) return 0;
  if (dbm >= -40) return 100;
  return Math.round(((dbm + 100) / 60) * 100);
};