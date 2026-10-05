import multer from 'multer';
import type { NextFunction, Request, Response } from 'express';

import { MAX_IMAGE_BYTES } from '../services/menuImageService';
import { ValidationError } from '../services/menuService';
import { handleDomainError } from '../utils/httpGuards';

/**
 * Route-scoped multipart parser for chef image uploads.
 *
 * `express.json()` only claims `application/json`, so a `multipart/form-data`
 * body reaches this middleware untouched and the rest of the API keeps its
 * existing JSON contract. Memory storage keeps the upload single-shot: the
 * handler hands the buffer straight to Cloud Storage, so there is nothing to
 * gain from a temp file and one less place to clean up.
 *
 * Only transport-level limits live here — one file, 5 MB ceiling — so a
 * hostile body is rejected before it is buffered. What the bytes *are*
 * (content type, non-empty) is the image service's decision, which keeps a
 * single source of truth regardless of caller.
 */
const parseMultipartImage = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_BYTES,
    files: 1,
    fields: 0,
  },
}).single('image');

function describeMultipartError(error: unknown): string {
  if (error instanceof multer.MulterError) {
    switch (error.code) {
      case 'LIMIT_FILE_SIZE':
        return 'image must be 5 MB or smaller';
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
    // The controller is skipped for a malformed body, so the terminator
    // below owns shaping the response.
    next(
      error instanceof ValidationError
        ? error
        : new ValidationError(describeMultipartError(error)),
    );
  });
}

/**
 * Terminates the multipart chain when parsing failed. Anything that is not
 * one of our own validation failures is forwarded untouched — the controller
 * already maps its own domain errors, and guessing here would relabel an
 * unrelated failure as a bad upload.
 */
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
