/**
 * Database seeder.
 *
 * @description Idempotent: if the demo users already exist nothing happens, so it is safe to
 * run on every container start (`SEED_ON_START=true`). Pass `--reset` to wipe all tables first.
 *
 * Usage:
 *   npm run db:seed          # only seeds an empty database
 *   npm run db:reseed        # TRUNCATE + seed
 */
import { PrismaClient, type Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import {
  DEMO_PASSWORD,
  seedCollections,
  seedComments,
  seedFollows,
  seedForks,
  seedLikes,
  seedSnippets,
  seedUsers,
  type SeedRevision,
  type SeedSnippet,
} from './seed-data';

const HOUR = 60 * 60 * 1000;

/**
 * Removes every row from every application table in one statement.
 * `TRUNCATE ... CASCADE` is much faster than DELETE and resets dependent tables atomically.
 */
async function reset(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE collection_items, collections, comments, likes, snippet_versions, snippets, follows, users CASCADE',
  );
}

/** Builds the list of revisions (history + current state) for a seed snippet. */
function revisionsOf(s: SeedSnippet): SeedRevision[] {
  const current: SeedRevision = {
    message: s.history?.length ? 'Polish and improvements' : 'Initial version',
    code: s.code,
    html: s.html,
    css: s.css,
    js: s.js,
  };
  return [...(s.history ?? []), current];
}

/**
 * Seeds users, snippets (with version history), collections, follows, likes, comments and forks.
 *
 * @param prisma - Connected Prisma client.
 * @param options.force - Truncate tables before seeding.
 * @returns `true` when data was inserted, `false` when the database was already seeded.
 */
export async function seed(
  prisma: PrismaClient,
  options: { force?: boolean } = {},
): Promise<boolean> {
  if (options.force) await reset(prisma);
  else if (await prisma.user.findUnique({ where: { username: 'nova' } })) return false;

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const now = Date.now();

  // ---- Users ----
  const users = new Map<string, string>(); // username -> id
  for (const [i, u] of seedUsers.entries()) {
    const created = await prisma.user.create({
      data: { ...u, passwordHash, createdAt: new Date(now - (60 - i * 5) * 24 * HOUR) },
    });
    users.set(u.username, created.id);
  }
  const userId = (username: string): string => {
    const id = users.get(username);
    if (!id) throw new Error(`Unknown seed user ${username}`);
    return id;
  };

  // ---- Snippets + versions ----
  const snippets = new Map<string, string>(); // key -> id
  for (const [i, s] of seedSnippets.entries()) {
    const revisions = revisionsOf(s);
    const last = revisions[revisions.length - 1] as SeedRevision;
    const createdAt = new Date(now - (seedSnippets.length - i) * 9 * HOUR);
    const authorId = userId(s.author);

    const versions: Prisma.SnippetVersionCreateManySnippetInput[] = revisions.map((r, idx) => ({
      version: idx + 1,
      title: s.title,
      description: s.description,
      language: s.language,
      code: r.code ?? '',
      html: r.html ?? '',
      css: r.css ?? '',
      js: r.js ?? '',
      message: r.message,
      authorId,
      createdAt: new Date(createdAt.getTime() + idx * 2 * HOUR),
    }));

    const created = await prisma.snippet.create({
      data: {
        title: s.title,
        description: s.description,
        kind: s.kind,
        language: s.language,
        framework: s.framework,
        tags: s.tags,
        code: last.code ?? '',
        html: last.html ?? '',
        css: last.css ?? '',
        js: last.js ?? '',
        authorId,
        currentVersion: revisions.length,
        viewCount: 40 + ((i * 37) % 260),
        createdAt,
        versions: { createMany: { data: versions } },
      },
    });
    snippets.set(s.key, created.id);
  }
  const snippetId = (key: string): string => {
    const id = snippets.get(key);
    if (!id) throw new Error(`Unknown seed snippet ${key}`);
    return id;
  };

  // ---- Social graph ----
  await prisma.follow.createMany({
    data: seedFollows.map(([follower, following]) => ({
      followerId: userId(follower),
      followingId: userId(following),
    })),
  });

  for (const [key, likers] of Object.entries(seedLikes)) {
    await prisma.like.createMany({
      data: likers.map((u) => ({ userId: userId(u), snippetId: snippetId(key) })),
    });
    await prisma.snippet.update({
      where: { id: snippetId(key) },
      data: { likeCount: likers.length },
    });
  }

  for (const c of seedComments) {
    await prisma.comment.create({
      data: { body: c.body, snippetId: snippetId(c.snippet), authorId: userId(c.author) },
    });
    await prisma.snippet.update({
      where: { id: snippetId(c.snippet) },
      data: { commentCount: { increment: 1 } },
    });
  }

  // ---- Collections ----
  for (const col of seedCollections) {
    await prisma.collection.create({
      data: {
        name: col.name,
        description: col.description,
        ownerId: userId(col.owner),
        items: { createMany: { data: col.snippets.map((k) => ({ snippetId: snippetId(k) })) } },
      },
    });
  }

  // ---- Forks (same steps as SnippetService.fork, inlined to keep the seed standalone) ----
  for (const f of seedForks) {
    const source = await prisma.snippet.findUniqueOrThrow({ where: { id: snippetId(f.snippet) } });
    const byId = userId(f.by);
    await prisma.$transaction([
      prisma.snippet.create({
        data: {
          title: source.title,
          description: source.description,
          kind: source.kind,
          language: source.language,
          framework: source.framework,
          tags: source.tags,
          code: source.code,
          html: source.html,
          css: source.css,
          js: source.js,
          authorId: byId,
          forkedFromId: source.id,
          versions: {
            create: {
              version: 1,
              title: source.title,
              description: source.description,
              language: source.language,
              code: source.code,
              html: source.html,
              css: source.css,
              js: source.js,
              message: `Forked from v${source.currentVersion}`,
              authorId: byId,
            },
          },
        },
      }),
      prisma.snippet.update({ where: { id: source.id }, data: { forkCount: { increment: 1 } } }),
    ]);
  }

  return true;
}

// Run only when executed directly (`tsx prisma/seed/seed.ts`), not when imported by tests.
if (require.main === module) {
  const prisma = new PrismaClient();
  const force = process.argv.includes('--reset');
  seed(prisma, { force })
    .then((inserted) => {
      console.info(
        inserted ? '[seed] Demo data inserted.' : '[seed] Database already seeded, skipping.',
      );
    })
    .catch((err) => {
      console.error('[seed] Failed:', err);
      process.exitCode = 1;
    })
    .finally(() => void prisma.$disconnect());
}
