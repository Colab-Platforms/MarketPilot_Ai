import type { NextFunction, Request, Response } from 'express';

// The API serves data and redirects, never pages, so nothing may frame or sniff its responses.
export function securityHeaders(_request: Request, response: Response, next: NextFunction): void {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('X-Frame-Options', 'DENY');
  response.setHeader('Referrer-Policy', 'no-referrer');
  // Browsers ignore this over plain HTTP, so local development is unaffected.
  response.setHeader('Strict-Transport-Security', 'max-age=31536000');
  next();
}
