import multer from 'multer';
import type { NextFunction, Request, Response } from 'express';

import { MAX_IMAGE_BYTES } from '../services/menuImageService';
import { ValidationError } from '../services/menuService';
import { handleDomainError } from '../utils/httpGuards';

const parseMultipartImage = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_BYTES,
    files: 1,
    fields: 0,
  },
  // Firebase Functions buffers the request before invoking Express, leaving
  // Multer's default request stream empty. Feed Busboy the original body.
  streamHandler: (req, busboy) => {
    const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
    if (rawBody) {
      (busboy as NodeJS.WritableStream & { end: (chunk: Buffer) => void }).end(
        rawBody,
      );
      return;
    }
    req.pipe(busboy);
  },
} as Parameters<typeof multer>[0] & {
  streamHandler: (
    req: Request,
    busboy: NodeJS.WritableStream,
  ) => void;
}).single('image');

function describeMultipartError(error: unknown): string {
  if (error instanceof multer.MulterError) {
    switch (error.code) {
      case 'LIMIT_FILE_SIZE':
        return 'image must be 1 MB or smaller';
      case 'LIMIT_UNEXPECTED_FILE':
        return 'image must be sent as a file field named "image"';
      case 'LIMIT_FILE_COUNT':
      case 'LIMIT_FIELD_COUNT':
        return 'only one image file may be uploaded per request';
      default:
        return 'image upload is malformed';
    }
  }
  return 'image upload could not be read';
}

export function uploadMenuImage(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  parseMultipartImage(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }
    next(
      error instanceof ValidationError
        ? error
        : new ValidationError(describeMultipartError(error)),
    );
  });
}

export function handleMenuImageUploadError(
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (error instanceof ValidationError) {
    handleDomainError(error, res, next);
    return;
  }
  next(error);
}
