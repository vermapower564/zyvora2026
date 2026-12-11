import { UserRole } from '../constants/roles';
import { hashPassword } from './auth';
import { normalizeIndianPhone } from './utils';

export interface FallbackAccount {
  id: string;
  email: string;
  phone: string;
  name: string;
  role: UserRole | string;
  passwordHash: string;
  avatar?: string | null;
  sellerId?: string;
  emailVerifiedAt?: string | null;
  passwordChangedAt?: string | null;
}

const globalForFallback = globalThis as unknown as {
  zyvoraFallbackAccounts: FallbackAccount[] | undefined;
};

function getAccountsStore(): FallbackAccount[] {
  if (!globalForFallback.zyvoraFallbackAccounts) {
    globalForFallback.zyvoraFallbackAccounts = [
      {
        id: 'usr_demo_customer_1',
        email: 'customer@zyvora.com',
        phone: '+919876543210',
        name: 'Roushan Kumar',
        role: UserRole.CUSTOMER,
        passwordHash: hashPassword('password123'),
        emailVerifiedAt: null,
        passwordChangedAt: null,
      },
      {
        id: 'usr_seller_1',
        email: 'vendor@aurasound.com',
        phone: '+919988776655',
        name: 'Aura Sound Vendor Admin',
        role: UserRole.SELLER,
        sellerId: 'sel_tech',
        passwordHash: hashPassword('vendor123'),
        emailVerifiedAt: new Date().toISOString(),
        passwordChangedAt: null,
      },
      {
        id: 'usr_admin_1',
        email: 'admin@zyvora.com',
        phone: '+919999900001',
        name: 'Roushan Verma (Super Admin)',
        role: 'SUPER_ADMIN',
        passwordHash: hashPassword('admin123'),
        emailVerifiedAt: new Date().toISOString(),
        passwordChangedAt: null,
      },
    ];
  }
  return globalForFallback.zyvoraFallbackAccounts;
}

export function findDemoAccount(identifier: string, normalizedPhone: string): FallbackAccount | undefined {
  const lower = identifier.toLowerCase().trim();
  const digits = normalizedPhone || (!lower.includes('@') ? normalizeIndianPhone(lower) : '');
  return getAccountsStore().find(
    (acc) =>
      acc.email.toLowerCase() === lower ||
      (digits && acc.phone.endsWith(digits))
  );
}

export function findFallbackAccountById(userId: string): FallbackAccount | undefined {
  return getAccountsStore().find((acc) => acc.id === userId);
}

export function upsertFallbackAccount(account: FallbackAccount): void {
  const store = getAccountsStore();
  const idx = store.findIndex(
    (a) => a.id === account.id || a.email.toLowerCase() === account.email.toLowerCase()
  );
  if (idx > -1) {
    store[idx] = account;
  } else {
    store.push(account);
  }
}

export function updateFallbackPassword(userId: string, newPasswordHash: string): boolean {
  const store = getAccountsStore();
  const account = store.find((a) => a.id === userId);
  if (!account) return false;
  account.passwordHash = newPasswordHash;
  account.passwordChangedAt = new Date().toISOString();
  return true;
}

export function markFallbackEmailVerified(userId: string): boolean {
  const store = getAccountsStore();
  const account = store.find((a) => a.id === userId);
  if (!account) return false;
  account.emailVerifiedAt = new Date().toISOString();
  return true;
}

export function updateFallbackAvatar(userId: string, avatarUrl: string): boolean {
  const store = getAccountsStore();
  const account = store.find((a) => a.id === userId);
  if (!account) return false;
  account.avatar = avatarUrl;
  return true;
}
