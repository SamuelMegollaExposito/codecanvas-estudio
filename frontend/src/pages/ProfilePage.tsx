import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Calendar,
  FolderOpen,
  GitFork,
  Github,
  Globe,
  Code2,
  Pencil,
  Star,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CollectionCard } from '@/components/collections/CollectionCard';
import { LanguageStats } from '@/components/profile/LanguageStats';
import { SnippetGrid } from '@/components/snippets/SnippetCard';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { CardSkeletonGrid, EmptyState } from '@/components/ui/States';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { compactNumber, gradientFor } from '@/lib/format';
import type { Profile } from '@/lib/types';

/** Public developer profile: identity, social counters, language stats, snippets and collections. */
export default function ProfilePage() {
  const { username = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'collections' ? 'collections' : 'snippets';
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);

  const profile = useQuery({
    queryKey: ['profile', username, user?.id],
    queryFn: () => api.users.profile(username),
  });
  const snippets = useInfiniteQuery({
    queryKey: ['feed', 'user', username, user?.id],
    queryFn: ({ pageParam }) => api.users.snippets(username, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const collections = useQuery({
    queryKey: ['collections', username, user?.id],
    queryFn: () => api.users.collections(username),
    enabled: tab === 'collections',
  });

  const follow = useMutation({
    mutationFn: (p: Profile) =>
      p.followedByMe ? api.users.unfollow(username) : api.users.follow(username),
    onSuccess: (res) =>
      queryClient.setQueryData<Profile>(['profile', username, user?.id], (p) =>
        p
          ? { ...p, followedByMe: res.following, stats: { ...p.stats, followers: res.followers } }
          : p,
      ),
  });

  if (profile.isLoading)
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="skeleton h-56 rounded-2xl" />
      </div>
    );
  if (!profile.data)
    return (
      <div className="mx-auto max-w-3xl px-4 py-20">
        <EmptyState icon={UserPlus} title="User not found" />
      </div>
    );

  const p = profile.data;
  const isMe = user?.username === p.username;
  const stats = [
    { label: 'Snippets', value: p.stats.snippets, icon: Code2 },
    { label: 'Stars received', value: p.stats.starsReceived, icon: Star },
    { label: 'Forks received', value: p.stats.forksReceived, icon: GitFork },
  ];
  const items = snippets.data?.pages.flatMap((pg) => pg.items) ?? [];

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 sm:px-6 lg:px-10">
      <div
        className="relative -mx-4 h-40 overflow-hidden sm:-mx-6 lg:-mx-10"
        style={{ background: gradientFor(p.username) }}
      >
        <div className="bg-grid absolute inset-0 opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/30 to-transparent" />
      </div>

      <div className="relative -mt-16 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="flex items-end gap-5">
          <Avatar user={p} size="xl" className="ring-4 ring-canvas" />
          <div className="pb-1">
            <h1 className="text-2xl font-semibold tracking-tight">{p.displayName}</h1>
            <p className="text-muted">@{p.username}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isMe ? (
            <Button onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" /> Edit profile
            </Button>
          ) : user ? (
            <Button
              variant={p.followedByMe ? 'secondary' : 'primary'}
              loading={follow.isPending}
              onClick={() => follow.mutate(p)}
            >
              {p.followedByMe ? (
                <UserCheck className="h-4 w-4" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              {p.followedByMe ? 'Following' : 'Follow'}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[300px_1fr]">
        <aside className="space-y-6">
          <section className="rounded-2xl border border-line bg-surface p-5">
            {p.bio && <p className="text-sm leading-relaxed">{p.bio}</p>}
            <div className="mt-4 flex gap-5 text-sm">
              <span>
                <b>{compactNumber(p.stats.followers)}</b>{' '}
                <span className="text-muted">followers</span>
              </span>
              <span>
                <b>{compactNumber(p.stats.following)}</b>{' '}
                <span className="text-muted">following</span>
              </span>
            </div>
            <ul className="mt-4 space-y-2 text-sm text-muted">
              {p.githubUrl && (
                <li>
                  <a
                    href={p.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 hover:text-fg"
                  >
                    <Github className="h-4 w-4" /> {p.githubUrl.replace(/^https?:\/\//, '')}
                  </a>
                </li>
              )}
              {p.websiteUrl && (
                <li>
                  <a
                    href={p.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 hover:text-fg"
                  >
                    <Globe className="h-4 w-4" /> {p.websiteUrl.replace(/^https?:\/\//, '')}
                  </a>
                </li>
              )}
              <li className="flex items-center gap-2">
                <Calendar className="h-4 w-4" /> Joined{' '}
                {new Date(p.createdAt).toLocaleDateString('en', { month: 'long', year: 'numeric' })}
              </li>
            </ul>
          </section>

          <section className="grid grid-cols-3 gap-2">
            {stats.map(({ label, value, icon: Icon }) => (
              <div key={label} className="rounded-xl border border-line bg-surface p-3 text-center">
                <Icon className="mx-auto h-4 w-4 text-accent" />
                <p className="mt-1.5 text-lg font-semibold tabular-nums">{compactNumber(value)}</p>
                <p className="text-[10.5px] leading-tight text-muted">{label}</p>
              </div>
            ))}
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
              <BarChart3 className="h-4 w-4 text-cyan" /> Languages
            </h2>
            <LanguageStats languages={p.languages} />
          </section>
        </aside>

        <section className="min-w-0">
          <div className="mb-5 flex gap-1 border-b border-line">
            {(['snippets', 'collections'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setParams(t === 'snippets' ? {} : { tab: t }, { replace: true })}
                className={cn(
                  '-mb-px flex items-center gap-2 border-b-2 border-transparent px-4 py-2.5 text-sm font-medium capitalize text-muted',
                  tab === t && 'border-accent text-fg',
                )}
              >
                {t === 'snippets' ? (
                  <Code2 className="h-4 w-4" />
                ) : (
                  <FolderOpen className="h-4 w-4" />
                )}{' '}
                {t}
              </button>
            ))}
          </div>

          {tab === 'snippets' ? (
            snippets.isLoading ? (
              <CardSkeletonGrid count={4} />
            ) : items.length ? (
              <>
                <SnippetGrid snippets={items} columns="md:columns-2" />
                {snippets.hasNextPage && (
                  <div className="mt-4 text-center">
                    <Button
                      loading={snippets.isFetchingNextPage}
                      onClick={() => snippets.fetchNextPage()}
                    >
                      Load more
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <EmptyState
                icon={Code2}
                title="No snippets yet"
                action={
                  isMe ? (
                    <Link to="/new" className="text-sm font-medium text-accent">
                      Create your first one →
                    </Link>
                  ) : undefined
                }
              />
            )
          ) : collections.isLoading ? (
            <CardSkeletonGrid count={2} />
          ) : collections.data?.length ? (
            <div className="grid gap-5 pt-2 sm:grid-cols-2">
              {collections.data.map((c) => (
                <CollectionCard key={c.id} collection={c} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={FolderOpen}
              title="No collections yet"
              hint="Save snippets with the bookmark button to build collections."
            />
          )}
        </section>
      </div>

      {editing && <EditProfileDialog profile={p} onClose={() => setEditing(false)} />}
    </div>
  );
}

function EditProfileDialog({ profile, onClose }: { profile: Profile; onClose: () => void }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState({
    displayName: profile.displayName,
    bio: profile.bio ?? '',
    githubUrl: profile.githubUrl ?? '',
    websiteUrl: profile.websiteUrl ?? '',
  });
  const save = useMutation({
    mutationFn: () => api.users.updateMe({ ...form, bio: form.bio || null }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      void queryClient.invalidateQueries({ queryKey: ['me'] });
      toast('Profile updated');
      onClose();
    },
    onError: (e) => toast(e instanceof ApiError ? e.message : 'Could not save', 'error'),
  });
  const field = (key: keyof typeof form, label: string, placeholder = '') => (
    <label className="block text-sm">
      <span className="mb-1.5 block text-muted">{label}</span>
      {key === 'bio' ? (
        <textarea
          className="input h-auto resize-none py-2"
          rows={3}
          maxLength={280}
          value={form[key]}
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        />
      ) : (
        <input
          className="input"
          placeholder={placeholder}
          value={form[key]}
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        />
      )}
    </label>
  );
  return (
    <Dialog open onClose={onClose} title="Edit profile">
      <form
        className="space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        {field('displayName', 'Display name')}
        {field('bio', 'Bio')}
        {field('githubUrl', 'GitHub', 'https://github.com/you')}
        {field('websiteUrl', 'Website', 'https://you.dev')}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={save.isPending}>
            Save
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
