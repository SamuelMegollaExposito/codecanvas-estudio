import { lazy, Suspense } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { buttonClasses } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/States';

// Route-level code splitting: each page is downloaded the first time it is visited.
const ExplorePage = lazy(() => import('@/pages/ExplorePage'));
const SnippetPage = lazy(() => import('@/pages/SnippetPage'));
const EditorPage = lazy(() => import('@/pages/EditorPage'));
const SearchPage = lazy(() => import('@/pages/SearchPage'));
const ProfilePage = lazy(() => import('@/pages/ProfilePage'));
const CollectionPage = lazy(() => import('@/pages/CollectionPage'));
const AuthPage = lazy(() => import('@/pages/AuthPage'));

function PageFallback() {
  return (
    <div className="mx-auto max-w-7xl space-y-4 px-10 py-12">
      <div className="skeleton h-8 w-64" />
      <div className="skeleton h-4 w-96" />
    </div>
  );
}

function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-24">
      <EmptyState
        icon={Compass}
        title="404 — this page does not exist"
        hint="The link may be broken or the snippet was deleted."
        action={
          <Link to="/" className={buttonClasses('primary')}>
            Back to explore
          </Link>
        }
      />
    </div>
  );
}

/** Route table. Auth pages render full-screen; everything else lives inside the app shell. */
export default function App() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route element={<AppShell />}>
          <Route index element={<ExplorePage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/new" element={<EditorPage />} />
          <Route path="/s/:id" element={<SnippetPage />} />
          <Route path="/s/:id/edit" element={<EditorPage />} />
          <Route path="/u/:username" element={<ProfilePage />} />
          <Route path="/c/:id" element={<CollectionPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
