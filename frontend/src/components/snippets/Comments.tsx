import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquare, Send, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { api, ApiError } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import type { Snippet } from '@/lib/types';

/**
 * Comment thread. Bodies are rendered as React text nodes, which React escapes automatically:
 * a comment like `<img onerror=...>` is shown literally, never interpreted as HTML.
 */
export function Comments({ snippet }: { snippet: Snippet }) {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [body, setBody] = useState('');
  const comments = useQuery({
    queryKey: ['comments', snippet.id],
    queryFn: () => api.snippets.comments(snippet.id),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['comments', snippet.id] });
    void queryClient.invalidateQueries({ queryKey: ['snippet', snippet.id] });
  };
  const add = useMutation({
    mutationFn: () => api.snippets.addComment(snippet.id, body),
    onSuccess: () => {
      setBody('');
      refresh();
    },
    onError: (e) => toast(e instanceof ApiError ? e.message : 'Could not comment', 'error'),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.snippets.deleteComment(id),
    onSuccess: refresh,
  });

  return (
    <section className="rounded-2xl border border-line bg-surface">
      <header className="flex items-center gap-2 border-b border-line px-5 py-3 text-sm font-semibold">
        <MessageSquare className="h-4 w-4 text-cyan" /> Comments
        <span className="text-xs font-normal text-subtle">{comments.data?.length ?? 0}</span>
      </header>
      <ul className="divide-y divide-line">
        {comments.data?.map((c) => (
          <li key={c.id} className="group flex gap-3 px-5 py-4">
            <Link to={`/u/${c.author.username}`}>
              <Avatar user={c.author} size="md" />
            </Link>
            <div className="min-w-0 flex-1">
              <p className="text-[13px]">
                <Link to={`/u/${c.author.username}`} className="font-semibold hover:underline">
                  {c.author.displayName}
                </Link>{' '}
                <span className="text-subtle">· {timeAgo(c.createdAt)}</span>
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-fg/90">
                {c.body}
              </p>
            </div>
            {user && (user.id === c.author.id || user.id === snippet.author.id) && (
              <button
                onClick={() => remove.mutate(c.id)}
                className="h-7 rounded-md p-1.5 text-subtle opacity-0 hover:bg-elevated hover:text-danger group-hover:opacity-100"
                aria-label="Delete comment"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </li>
        ))}
        {comments.data?.length === 0 && (
          <li className="px-5 py-8 text-center text-sm text-muted">
            No comments yet. Start the conversation!
          </li>
        )}
      </ul>
      {user ? (
        <form
          className="flex items-end gap-3 border-t border-line p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (body.trim()) add.mutate();
          }}
        >
          <Avatar user={user} size="md" />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={2}
            maxLength={1000}
            placeholder="Share feedback, a tip or a question…"
            className="input h-auto flex-1 resize-none py-2"
          />
          <Button type="submit" variant="primary" loading={add.isPending} disabled={!body.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
      ) : (
        <p className="border-t border-line px-5 py-4 text-sm text-muted">
          <Link to="/login" className="font-medium text-accent hover:underline">
            Sign in
          </Link>{' '}
          to join the conversation.
        </p>
      )}
    </section>
  );
}
