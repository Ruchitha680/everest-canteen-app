import type { NextFunction, Request, Response } from 'express';
import { errorHandler, notFoundHandler } from './errorHandler';

function createMockResponse() {
  const json = jest.fn();
  const status = jest.fn(() => ({ json }));
  return { status, json } as unknown as Response;
}

const REQ = {} as Request;
const NEXT = jest.fn() as NextFunction;

describe('notFoundHandler', () => {
  it('responds 404 with a NOT_FOUND error envelope', () => {
    const res = createMockResponse();

    notFoundHandler(REQ, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.status(404).json).toHaveBeenCalledWith({
      error: { code: 'NOT_FOUND', message: 'Route not found' },
    });
  });
});

describe('errorHandler', () => {
  it('responds 500 with an INTERNAL envelope and never leaks the error details', () => {
    const res = createMockResponse();
    const secretError = new Error('database password is hunter2');

    errorHandler(secretError, REQ, res, NEXT);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.status(500).json).toHaveBeenCalledWith({
      error: { code: 'INTERNAL', message: 'Internal server error' },
    });
  });
});
