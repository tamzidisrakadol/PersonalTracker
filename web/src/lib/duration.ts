// Elapsed ms -> hours, rounded to the nearest quarter (the app's time unit).
export const hoursFromMs = (ms: number): number => Math.max(0, Math.round((ms / 3.6e6) * 4) / 4)
