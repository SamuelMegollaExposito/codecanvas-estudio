/**
 * @description Base class for every *expected* error of the domain.
 * The central error handler turns it into a JSON response using `statusCode` and `code`;
 * anything that is not an `AppError` is treated as an unexpected 500.
 */
export class AppError extends Error {
  /**
   * @param statusCode - HTTP status that best describes the failure.
   * @param code - Stable, machine-readable identifier (e.g. `SNIPPET_NOT_FOUND`).
   * @param message - Human-readable explanation sent to the client.
   * @param details - Optional structured payload (validation issues, conflicting ids...).
   */
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

/** 400 – the request is syntactically valid but semantically wrong. */
export class BadRequestError extends AppError {
  constructor(message: string, details?: unknown) {
    super(400, 'BAD_REQUEST', message, details);
  }
}

/** 401 – missing or invalid credentials. */
export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(401, 'UNAUTHORIZED', message);
  }
}

/** 403 – authenticated but not allowed to touch the resource. */
export class ForbiddenError extends AppError {
  constructor(message = 'You are not allowed to perform this action') {
    super(403, 'FORBIDDEN', message);
  }
}

/** 404 – the resource does not exist (or is private and therefore hidden). */
export class NotFoundError extends AppError {
  constructor(resource: string) {
    super(404, `${resource.toUpperCase().replace(/\s+/g, '_')}_NOT_FOUND`, `${resource} not found`);
  }
}

/** 409 – unique constraint or state conflict (duplicate username, already following...). */
export class ConflictError extends AppError {
  constructor(message: string, details?: unknown) {
    super(409, 'CONFLICT', message, details);
  }
}
