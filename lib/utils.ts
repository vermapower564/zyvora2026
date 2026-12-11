import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency: string = 'INR'): string {
  if (isNaN(amount) || amount === null || amount === undefined) {
    return currency === 'USD' ? '$0' : '₹0';
  }

  const symbol = currency === 'USD' ? '$' : '₹';

  // Format with Indian Rupee symbol (₹) and Indian number system (en-IN)
  try {
    const formatted = new Intl.NumberFormat('en-IN', {
      maximumFractionDigits: 0,
    }).format(amount);
    return `${symbol}${formatted}`;
  } catch {
    return `${symbol}${amount.toLocaleString('en-IN')}`;
  }
}

export function formatDate(dateString: string | Date): string {
  if (!dateString) return '';
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

/**
 * Returns normalized 10-digit Indian mobile number (e.g. "9876543210").
 */
export function normalizeIndianPhone(phone: string): string {
  if (!phone) return '';
  let cleaned = phone.replace(/[\s\-\(\)]/g, '');

  if (cleaned.startsWith('+91')) {
    cleaned = cleaned.substring(3);
  } else if (cleaned.startsWith('91') && cleaned.length === 12) {
    cleaned = cleaned.substring(2);
  } else if (cleaned.startsWith('0') && cleaned.length === 11) {
    cleaned = cleaned.substring(1);
  }

  return cleaned;
}

/**
 * Normalizes Indian mobile numbers to canonical E.164 "+91XXXXXXXXXX" format.
 */
export function formatIndianPhoneE164(phone: string): string {
  const digits = normalizeIndianPhone(phone);
  if (!digits) return '';
  return digits.startsWith('+') ? digits : `+91${digits}`;
}

/**
 * Checks if an Indian mobile number is valid (10 digits starting with 6-9).
 */
export function isValidIndianPhone(phone: string): boolean {
  const digits = normalizeIndianPhone(phone);
  return /^[6-9]\d{9}$/.test(digits);
}

/**
 * Masks email or phone number for safe display in OTP screens.
 */
export function maskDestination(destination: string): string {
  if (destination.includes('@')) {
    const [local, domain] = destination.split('@');
    if (local.length <= 2) return `${local[0] || '*'}***@${domain}`;
    return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, local.length - 2))}@${domain}`;
  }
  const digits = normalizeIndianPhone(destination);
  if (digits.length >= 4) {
    return `+91 ******${digits.slice(-4)}`;
  }
  return '***';
}

export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-');
}
