import type { TestContext } from './test-app';

/** Minimal valid code snippet payload. */
export const codeSnippet = (overrides: Record<string, unknown> = {}) => ({
  kind: 'SNIPPET',
  title: 'Binary search in C++',
  description: 'Classic lower_bound implementation',
  language: 'cpp',
  tags: ['algorithms', 'cpp'],
  code: 'int lower_bound(const std::vector<int>& v, int x) { return 0; }',
  ...overrides,
});

/** Minimal valid UI component payload. */
export const component = (overrides: Record<string, unknown> = {}) => ({
  kind: 'COMPONENT',
  title: 'Glass button',
  description: 'Frosted glass button',
  language: 'html',
  tags: ['button', 'glassmorphism'],
  html: '<button class="glass">Click</button>',
  css: '.glass { backdrop-filter: blur(8px); }',
  js: '',
  ...overrides,
});

/** Creates a snippet through the API and returns the response body. */
export async function createSnippet(
  ctx: TestContext,
  auth: { Authorization: string },
  payload: Record<string, unknown> = codeSnippet(),
) {
  const res = await ctx.http.post('/api/snippets').set(auth).send(payload).expect(201);
  return res.body as { id: string; currentVersion: number; [k: string]: unknown };
}
