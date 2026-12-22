import { Request, Response, NextFunction } from 'express';
import { MulterError } from 'multer';
import { logger } from '../services/logger';

/** An error that carries the 4xx status to answer with. */
export function httpError(status: number, message: string): Error & { status: number } {
  return Object.assign(new Error(message), { status });
}

function statusOf(err: any): number {
  if (err instanceof MulterError) return err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
  const status = err?.status ?? err?.statusCode;
  return Number.isInteger(status) && status >= 400 && status < 600 ? status : 500;
}

/** Answers unknown API paths with JSON, like the routes do. */
export function apiNotFound(_req: Request, res: Response): void {
  res.status(404).json({ error: 'Not found' });
}

/**
 * Last error handler: a JSON answer in place of the HTML page of Express.
 * Express needs all four parameters to recognise an error handler.
 */
export function jsonErrorHandler(err: any, req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(err);
    return;
  }
  const status = statusOf(err);
  if (status >= 500) {
    logger.error('Unhandled request error', { method: req.method, path: req.path, error: err?.stack ?? String(err) });
    res.status(status).json({ error: 'Internal server error' });
    return;
  }
  const message = err.type === 'entity.parse.failed' ? 'Request body is not valid JSON' : err.message;
  res.status(status).json({ error: message });
}
