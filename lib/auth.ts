import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { UserRole } from '../constants/roles';
import { User } from '../types/user';
import { signToken, verifyToken, TokenPayload, getAuthorizedWorkspaces } from './token';

export const AUTH_COOKIE_NAME = 'zyvora_token';

export interface AuthSession {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
}

/**
 * Hashes a password with Node's crypto.scryptSync and a 16-byte random salt.
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derivedKey}`;
}

/**
 * Verifies a plaintext password against a stored scrypt hash in constant time.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash || !storedHash.startsWith('scrypt$')) {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [, salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  const keyBuffer = Buffer.from(keyHex, 'hex');
  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  if (keyBuffer.length !== derivedBuffer.length) return false;

  return crypto.timingSafeEqual(keyBuffer, derivedBuffer);
}

/**
 * Generates a cryptographically secure 6-digit numeric OTP.
 */
export function generateOtpCode(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Hashes sensitive tokens or OTP codes with SHA-256 before database storage.
 */
export function hashSecret(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

/**
 * Generates a cryptographically secure random token for password resets.
 */
export function generateSecureToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export async function generateSessionToken(user: {
  id: string;
  email: string;
  name: string;
  role: UserRole | string;
  workspace?: UserRole | string;
  sellerId?: string;
}): Promise<string> {
  return signToken({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    workspace: user.workspace || user.role,
    sellerId: user.sellerId,
  });
}

export async function getSessionFromRequest(request: Request): Promise<TokenPayload | null> {
  const authHeader = request.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    const verified = await verifyToken(bearer);
    if (verified) return verified;
  }

  const cookieHeader = request.headers.get('cookie');
  if (cookieHeader) {
    const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${AUTH_COOKIE_NAME}=([^;]+)`));
    if (match?.[1]) {
      return verifyToken(decodeURIComponent(match[1]));
    }
  }

  return null;
}

export async function getServerSession(): Promise<TokenPayload | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
    if (!token) return null;
    return verifyToken(token);
  } catch {
    return null;
  }
}

export function setAuthCookie(response: NextResponse, token: string): void {
  response.cookies.set({
    name: AUTH_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  });
}

export function clearAuthCookie(response: NextResponse): void {
  response.cookies.set({
    name: AUTH_COOKIE_NAME,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export function isAdminRole(role?: string | null): boolean {
  return role === 'ADMIN' || role === 'SUPER_ADMIN';
}

export function isSellerOrAdminRole(role?: string | null): boolean {
  return role === 'SELLER' || isAdminRole(role);
}

export { getAuthorizedWorkspaces, verifyToken };
