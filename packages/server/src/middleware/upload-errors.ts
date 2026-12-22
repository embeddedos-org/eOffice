import { NextFunction, Request, RequestHandler, Response } from 'express';
import { MulterError } from 'multer';

/** Run a multer middleware and answer its errors as JSON client errors. */
export function uploadErrors(middleware: RequestHandler): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    middleware(req, res, (err?: unknown) => {
      if (err instanceof MulterError) {
        res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: err.message });
        return;
      }
      next(err);
    });
  };
}
