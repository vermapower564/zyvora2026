import { UserRole } from '../constants/roles';
import { hashPassword } from './auth';

export interface DemoAccount {
  id: string;
  email: string;
  phone: string;
  name: string;
  role: UserRole | string;
  passwordHash: string;
  sellerId?: string;
}

/**
 * Fallback accounts for local preview when MySQL is offline.
 * Passwords are scrypt-hashed at runtime and verified through the exact same verifyPassword flow.
 */
const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: 'usr_demo_customer_1',
    email: 'customer@zyvora.com',
    phone: '+919876543210',
    name: 'Roushan Kumar',
    role: UserRole.CUSTOMER,
    passwordHash: hashPassword('password123'),
  },
  {
    id: 'usr_seller_1',
    email: 'vendor@aurasound.com',
    phone: '+919988776655',
    name: 'Aura Sound Vendor Admin',
    role: UserRole.SELLER,
    sellerId: 'sel_tech',
    passwordHash: hashPassword('vendor123'),
  },
  {
    id: 'usr_admin_1',
    email: 'admin@zyvora.com',
    phone: '+919999900001',
    name: 'Roushan Verma (Super Admin)',
    role: 'SUPER_ADMIN',
    passwordHash: hashPassword('admin123'),
  },
];

export function findDemoAccount(identifier: string, normalizedPhone: string): DemoAccount | undefined {
  const lower = identifier.toLowerCase().trim();
  return DEMO_ACCOUNTS.find(
    (acc) =>
      acc.email.toLowerCase() === lower ||
      (normalizedPhone && acc.phone.endsWith(normalizedPhone))
  );
}
