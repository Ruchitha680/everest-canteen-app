import type { Request, Response } from 'express';

import * as sessionService from '../services/sessionService';
import { passwordResetInvalidateHandler } from './passwordResetController';

jest.mock('../services/sessionService');

const mockInvalidateOnPasswordReset = jest.mocked(
  sessionService.invalidateOnPasswordReset,
);

function createReq(body: unknown): Request {
  return { body } as Request;
}

function createRes() {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  } as unknown as Response;
  return res;
}

const next = jest.fn();

describe('passwordResetInvalidateHandler', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns 400 when email is missing', async () => {
    const req = createReq({});
    const res = createRes();

    await passwordResetInvalidateHandler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockInvalidateOnPasswordReset).not.toHaveBeenCalled();
  });

  it('returns 400 when email is not a valid address', async () => {
    const req = createReq({ email: 'not-an-email' });
    const res = createRes();

    await passwordResetInvalidateHandler(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockInvalidateOnPasswordReset).not.toHaveBeenCalled();
  });

  it('invalidates the active session and reports success', async () => {
    mockInvalidateOnPasswordReset.mockResolvedValue({ invalidated: true });
    const req = createReq({ email: 'User@Everest.Engineering' });
    const res = createRes();

    await passwordResetInvalidateHandler(req, res, next);

    expect(mockInvalidateOnPasswordReset).toHaveBeenCalledWith(
      'user@everest.engineering',
    );
    expect(res.json).toHaveBeenCalledWith({ invalidated: true });
  });

  it('reports success without revealing unknown accounts', async () => {
    mockInvalidateOnPasswordReset.mockResolvedValue({ invalidated: false });
    const req = createReq({ email: 'ghost@everest.engineering' });
    const res = createRes();

    await passwordResetInvalidateHandler(req, res, next);

    expect(res.json).toHaveBeenCalledWith({ invalidated: false });
  });

  it('forwards unexpected errors to the error handler', async () => {
    mockInvalidateOnPasswordReset.mockRejectedValue(new Error('boom'));
    const req = createReq({ email: 'user@everest.engineering' });
    const res = createRes();

    await passwordResetInvalidateHandler(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.any(Error));
  });
});
