import { z } from 'zod';
import { cursorQuerySchema } from '../../shared/http/pagination';
import { LANGUAGE_IDS } from './languages';

const MAX_CODE = 100_000;
const MAX_PANE = 50_000;

const contentFields = {
  title: z.string().trim().min(1).max(120),
  description: z.string().max(500).default(''),
  language: z.enum(LANGUAGE_IDS),
  framework: z.string().trim().toLowerCase().max(32).nullish(),
  tags: z.array(z.string().max(32)).max(12).default([]),
  code: z.string().max(MAX_CODE).default(''),
  html: z.string().max(MAX_PANE).default(''),
  css: z.string().max(MAX_PANE).default(''),
  js: z.string().max(MAX_PANE).default(''),
  isPublic: z.boolean().default(true),
};

/**
 * Body of `POST /api/snippets`.
 * Cross-field rules live in `superRefine`: a code snippet needs code, a component needs at least
 * one non-empty pane.
 */
export const createSnippetSchema = z
  .object({ kind: z.enum(['SNIPPET', 'COMPONENT']), ...contentFields })
  .superRefine((value, ctx) => {
    if (value.kind === 'SNIPPET' && value.code.trim() === '') {
      ctx.addIssue({ code: 'custom', path: ['code'], message: 'A code snippet cannot be empty' });
    }
    if (value.kind === 'COMPONENT' && `${value.html}${value.css}${value.js}`.trim() === '') {
      ctx.addIssue({
        code: 'custom',
        path: ['html'],
        message: 'A component needs HTML, CSS or JS',
      });
    }
  });

/** Body of `PATCH /api/snippets/:id`: every field optional + an optional version message. */
export const updateSnippetSchema = z
  .object({
    title: contentFields.title,
    description: z.string().max(500),
    language: contentFields.language,
    framework: contentFields.framework,
    tags: z.array(z.string().max(32)).max(12),
    code: z.string().max(MAX_CODE),
    html: z.string().max(MAX_PANE),
    css: z.string().max(MAX_PANE),
    js: z.string().max(MAX_PANE),
    isPublic: z.boolean(),
    message: z.string().trim().max(200),
  })
  .partial();

/** Query of `GET /api/snippets`. */
export const listSnippetsQuerySchema = cursorQuerySchema.extend({
  feed: z.enum(['explore', 'trending', 'following']).default('explore'),
  kind: z.enum(['SNIPPET', 'COMPONENT']).optional(),
  language: z.enum(LANGUAGE_IDS).optional(),
});

export const idParamsSchema = z.object({ id: z.string().min(1).max(64) });
export const versionParamsSchema = idParamsSchema.extend({
  version: z.coerce.number().int().positive(),
});

export type CreateSnippetInput = z.infer<typeof createSnippetSchema>;
export type UpdateSnippetInput = z.infer<typeof updateSnippetSchema>;
export type ListSnippetsQuery = z.infer<typeof listSnippetsQuerySchema>;
