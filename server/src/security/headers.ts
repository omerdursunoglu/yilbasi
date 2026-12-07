import type { FastifyInstance } from 'fastify';

export function registerSecurityHeaders(app: FastifyInstance, isDev: boolean): void {
  const connectSrc = isDev
    ? "'self' ws: wss: http: https:"
    : "'self' ws: wss: https:";

  const csp = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https:",
    "worker-src 'self' blob:",
    `connect-src ${connectSrc}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; ');

  app.addHook('onSend', async (_req, reply, payload) => {
    reply.header('Content-Security-Policy', csp);
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('Referrer-Policy', 'no-referrer');
    reply.header('X-XSS-Protection', '0');
    reply.header('Permissions-Policy', 'camera=(), microphone=(self), geolocation=(), payment=()');
    return payload;
  });
}
