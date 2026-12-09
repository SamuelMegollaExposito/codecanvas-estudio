import { Prisma } from '@prisma/client';
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { AppError } from './app-error';

/** Shape of every error body returned by the API. */
export interface ErrorBody {
  error: { code: string; message: string; details?: unknown };
}

/**
 * @description Centralised Fastify error handler. It translates the different error families
 * (domain `AppError`, `ZodError`, Prisma known errors, Fastify's own errors) into one consistent
 * JSON contract so controllers never build error responses by hand.
 *
 * @param error - Whatever was thrown inside a route, hook or plugin.
 * @param request - Current request, used for structured logging.
 * @param reply - Reply used to send the normalised error.
 */
export function errorHandler(
  error: FastifyError | Error,
  request: FastifyRequest,
  reply: FastifyReply,
): FastifyReply {
  if (error instanceof AppError) {
    return reply.status(error.statusCode).send(body(error.code, error.message, error.details));
  }

  if (error instanceof ZodError) {
    const issues = error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    return reply.status(400).send(body('VALIDATION_ERROR', 'Request validation failed', issues));
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    // P2002 = unique constraint violation, P2025 = record to update/delete not found.
    if (error.code === 'P2002') {
      return reply.status(409).send(body('CONFLICT', 'Resource already exists', error.meta));
    }
    if (error.code === 'P2025') {
      return reply.status(404).send(body('NOT_FOUND', 'Resource not found'));
    }
  }

  const fastifyError = error as FastifyError;
  if (fastifyError.statusCode && fastifyError.statusCode < 500) {
    return reply
      .status(fastifyError.statusCode)
      .send(body(fastifyError.code ?? 'REQUEST_ERROR', fastifyError.message));
  }

  request.log.error({ err: error }, 'Unhandled error');
  return reply.status(500).send(body('INTERNAL_SERVER_ERROR', 'Something went wrong'));
}

function body(code: string, message: string, details?: unknown): ErrorBody {
  return { error: details === undefined ? { code, message } : { code, message, details } };
}
