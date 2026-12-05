import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
export function hashPin(pin: string) { const salt = randomBytes(16).toString('hex'); return salt + ':' + scryptSync(pin, salt, 32).toString('hex'); }
export function checkPin(pin: string, stored: string) {
  const [salt, h] = String(stored).split(':'); if (!salt || !h) return false;
  const a = scryptSync(pin, salt, 32), b = Buffer.from(h, 'hex'); return a.length === b.length && timingSafeEqual(a, b);
}
export const phoneKey = (cc: string, phone: string) => (String(cc || '+91').replace(/[^\d+]/g, '') + String(phone || '').replace(/\D/g, ''));
