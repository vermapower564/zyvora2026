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
 * Returns normalized 10-digit mobile digits when valid (strips spaces, dashes, parentheses, and optional +91 prefix).
 */
export function normalizeIndianPhone(phone: string): string {
  if (!phone) return '';
  const cleaned = phone.replace(/[\s\-\(\)]/g, '');

  if (cleaned.startsWith('+91')) {
    return cleaned.substring(3);
  }

  return cleaned;
}

/**
 * Normalizes mobile numbers to canonical E.164 "+91XXXXXXXXXX" format.
 */
export function formatIndianPhoneE164(phone: string): string {
  const digits = normalizeIndianPhone(phone);
  if (!digits) return '';
  return digits.startsWith('+') ? digits : `+91${digits}`;
}

/**
 * Enforces strictly 10 digits (e.g. 9876543210 or +91 9876543210).
 */
export function isValidIndianPhone(phone: string): boolean {
  const digits = normalizeIndianPhone(phone);
  return /^\d{10}$/.test(digits);
}

/**
 * Checks that an email contains '@' and a valid domain structure.
 */
export function isValidEmailWithAt(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.includes('@') && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

/**
 * Validates that an auth identifier is either a valid email (with '@') or strictly a 10-digit mobile number.
 */
export function isValidEmailOrTenDigitPhone(identifier: string): boolean {
  const trimmed = identifier.trim();
  if (!trimmed) return false;
  if (trimmed.includes('@')) {
    return isValidEmailWithAt(trimmed);
  }
  return isValidIndianPhone(trimmed);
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
