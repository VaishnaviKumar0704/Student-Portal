type AttemptWindow = { count: number; resetAt: number };

const attempts = new Map<string, AttemptWindow>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

export function checkRequestRateLimit(key: string, now = Date.now()) {
  const current = attempts.get(key);
  if (!current || current.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, remaining: MAX_ATTEMPTS - 1, retryAfterSeconds: 0 };
  }
  if (current.count >= MAX_ATTEMPTS) {
    return { allowed: false, remaining: 0, retryAfterSeconds: Math.ceil((current.resetAt - now) / 1000) };
  }
  current.count += 1;
  return { allowed: true, remaining: MAX_ATTEMPTS - current.count, retryAfterSeconds: 0 };
}

export const checkLoginRateLimit = checkRequestRateLimit;

export function resetLoginRateLimit(key: string) {
  attempts.delete(key);
}

export function clearLoginRateLimitsForTests() {
  attempts.clear();
}
