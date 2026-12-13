// Criptografia para privacidade (hash diário descartável) e sessão segura do painel /admin.
// Usa exclusivamente Web Crypto API padrão (Node 22+, Netlify Functions v2 e Edge), sem depender de @types/node.

export const ADMIN_COOKIE_NAME = 'sitio_admin';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i]!.toString(16).padStart(2, '0');
  }
  return out;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array | null {
  try {
    const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i]! ^ b[i]!;
  }
  return diff === 0;
}

async function hmacSha256(secret: string, message: string): Promise<Uint8Array> {
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await globalThis.crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return new Uint8Array(sig);
}

async function sha256(message: string): Promise<Uint8Array> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', encoder.encode(message));
  return new Uint8Array(digest);
}

/** Gera bytes aleatórios em hexadecimal (CSPRNG). */
export function randomHex(byteLength: number): string {
  const buf = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

/** Gera um sal aleatório de 256 bits para rotação diária. */
export function generateSalt(): string {
  return randomHex(32);
}

/**
 * Hash irreversível do visitante do dia.
 * O IP nunca é salvo em disco: entra apenas aqui em memória e, quando o sal diário é apagado
 * na virada do dia, torna-se matematicamente impossível recalcular ou cruzar visitas entre dias.
 */
export async function hashDailyVisitor(
  dailySalt: string,
  ip: string,
  userAgent: string,
  hostname: string,
): Promise<string> {
  const mac = await hmacSha256(dailySalt, `${ip}|${userAgent}|${hostname.toLowerCase()}`);
  return bytesToHex(mac).slice(0, 16);
}

/** Extrai o segredo de assinatura de sessão (usa ANALYTICS_SECRET ou deriva com separação de domínio). */
export async function deriveSigningSecret(
  explicitSecret: string | undefined,
  adminPassword: string | undefined,
): Promise<string | null> {
  const cleanExplicit = explicitSecret?.trim();
  if (cleanExplicit && cleanExplicit.length >= 16) return cleanExplicit;
  const cleanPass = adminPassword?.trim();
  if (!cleanPass) return null;
  const derived = await hmacSha256(cleanPass, 'sitio-recanto-admin-session-v1');
  return bytesToHex(derived);
}

/** Comparação em tempo constante (via SHA-256 para evitar vazamento do tamanho da senha). */
export async function verifyAdminPassword(candidate: string, configured: string): Promise<boolean> {
  if (!candidate || !configured) return false;
  const [a, b] = await Promise.all([sha256(candidate), sha256(configured)]);
  return constantTimeEqual(a, b);
}

interface SessionPayload {
  sub: 'admin';
  iat: number;
  exp: number;
  v: 1;
}

export async function createSessionToken(
  secret: string,
  ttlSeconds: number,
  nowMs = Date.now(),
): Promise<string> {
  const nowSec = Math.floor(nowMs / 1000);
  const payload: SessionPayload = {
    sub: 'admin',
    iat: nowSec,
    exp: nowSec + ttlSeconds,
    v: 1,
  };
  const encoded = bytesToBase64Url(encoder.encode(JSON.stringify(payload)));
  const sig = bytesToBase64Url(await hmacSha256(secret, encoded));
  return `${encoded}.${sig}`;
}

export async function verifySessionToken(
  token: string | undefined | null,
  secret: string | null,
  nowMs = Date.now(),
): Promise<boolean> {
  if (!token || !secret) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts as [string, string];
  if (!encoded || !sig) return false;

  const expected = bytesToBase64Url(await hmacSha256(secret, encoded));
  if (!constantTimeEqual(encoder.encode(sig), encoder.encode(expected))) return false;

  const decodedBytes = base64UrlToBytes(encoded);
  if (!decodedBytes) return false;

  try {
    const parsed = JSON.parse(decoder.decode(decodedBytes)) as Partial<SessionPayload>;
    if (parsed.sub !== 'admin' || parsed.v !== 1 || typeof parsed.exp !== 'number') return false;
    return parsed.exp > Math.floor(nowMs / 1000);
  } catch {
    return false;
  }
}

export function parseCookie(cookieHeader: string | null | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return undefined;
}

/**
 * Cookie estritamente necessário de autenticação do /admin.
 * Path=/api cobre /api/admin/* e também /api/analytics (para ignorar visitas do próprio dono logado).
 * Visitantes comuns do site NUNCA recebem este cookie.
 */
export function buildSessionCookie(token: string, maxAgeSeconds: number, secure: boolean): string {
  const parts = [
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/api',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function buildClearSessionCookie(secure: boolean): string {
  const parts = [
    `${ADMIN_COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/api',
    'Max-Age=0',
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function extractClientIp(request: Request, contextIp?: string): string {
  const fromContext = contextIp?.trim();
  if (fromContext) return fromContext;
  const nf = request.headers.get('x-nf-client-connection-ip')?.trim();
  if (nf) return nf;
  const xff = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (xff) return xff;
  return '0.0.0.0';
}

export function isSecureRequest(request: Request): boolean {
  try {
    const url = new URL(request.url);
    return url.protocol === 'https:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1';
  } catch {
    return true;
  }
}

export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get('origin');
  const reqOrigin = new URL(request.url).origin;
  if (origin) return origin === reqOrigin;
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') return false;
  return true;
}
