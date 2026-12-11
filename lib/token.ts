import { UserRole } from '../constants/roles';

export interface TokenPayload {
  id: string;
  email: string;
  name: string;
  role: UserRole | string;
  workspace?: UserRole | string;
  sellerId?: string;
  exp: number;
  iat: number;
}

const textEncoder = new TextEncoder();

function getSigningSecret(): string {
  const secret =
    process.env.JWT_SECRET ||
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    (process.env.NODE_ENV !== 'production' ? 'zyvora-local-dev-secret-key-do-not-use-in-prod' : '');

  if (!secret) {
    throw new Error('Authentication secret (JWT_SECRET or AUTH_SECRET) is not configured.');
  }
  return secret;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): Uint8Array {
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey(secret: string, usage: 'sign' | 'verify'): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    [usage]
  );
}

/**
 * Signs an HS256 JWT token using Web Crypto (compatible with both Edge Proxy and Node.js APIs).
 */
export async function signToken(
  payload: Omit<TokenPayload, 'exp' | 'iat'>,
  expiresInSeconds: number = 7 * 24 * 60 * 60
): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  const fullPayload: TokenPayload = {
    ...payload,
    workspace: payload.workspace || payload.role,
    iat: nowSec,
    exp: nowSec + expiresInSeconds,
  };

  const headerPart = toBase64Url(textEncoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const payloadPart = toBase64Url(textEncoder.encode(JSON.stringify(fullPayload)));
  const signingInput = `${headerPart}.${payloadPart}`;

  const key = await importHmacKey(getSigningSecret(), 'sign');
  const signatureBuffer = await crypto.subtle.sign('HMAC', key, textEncoder.encode(signingInput));
  const signaturePart = toBase64Url(new Uint8Array(signatureBuffer));

  return `${signingInput}.${signaturePart}`;
}

/**
 * Verifies an HS256 JWT token's cryptographic signature and expiration.
 */
export async function verifyToken(token: string): Promise<TokenPayload | null> {
  if (!token || typeof token !== 'string') return null;

  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerPart, payloadPart, signaturePart] = parts;
  if (!headerPart || !payloadPart || !signaturePart) return null;

  try {
    const key = await importHmacKey(getSigningSecret(), 'verify');
    const signingInput = `${headerPart}.${payloadPart}`;
    const signatureBytes = fromBase64Url(signaturePart);

    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      signatureBytes.buffer as ArrayBuffer,
      textEncoder.encode(signingInput)
    );

    if (!valid) return null;

    const payloadJson = new TextDecoder().decode(fromBase64Url(payloadPart));
    const parsed = JSON.parse(payloadJson) as TokenPayload;

    const nowSec = Math.floor(Date.now() / 1000);
    if (!parsed.exp || parsed.exp < nowSec) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function getAuthorizedWorkspaces(
  role: string,
  hasSellerProfile: boolean = false
): string[] {
  if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
    return ['CUSTOMER', 'SELLER', 'ADMIN'];
  }
  if (role === 'SELLER' || hasSellerProfile) {
    return ['CUSTOMER', 'SELLER'];
  }
  return ['CUSTOMER'];
}
