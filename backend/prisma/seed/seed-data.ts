/**
 * Demo content loaded by `seed.ts`.
 *
 * @description Kept separate from the seeding logic so the data reads like a fixture file:
 * five fictional developers, fifteen snippets / UI components, thematic collections and
 * social activity (follows, likes, comments) that make the gallery look alive on first boot.
 */

export const DEMO_PASSWORD = 'codecanvas123';

export interface SeedUser {
  username: string;
  email: string;
  displayName: string;
  bio: string;
  githubUrl?: string;
  websiteUrl?: string;
}

export const seedUsers: SeedUser[] = [
  {
    username: 'nova',
    email: 'nova@codecanvas.dev',
    displayName: 'Nova Reyes',
    bio: 'UI engineer obsessed with motion design, glass and neon. CSS is my love language.',
    githubUrl: 'https://github.com/nova-ui',
    websiteUrl: 'https://nova.design',
  },
  {
    username: 'kai',
    email: 'kai@codecanvas.dev',
    displayName: 'Kai Tanaka',
    bio: 'Systems programmer. Modern C++, zero-cost abstractions and compile-time tricks.',
    githubUrl: 'https://github.com/kai-cpp',
  },
  {
    username: 'mira',
    email: 'mira@codecanvas.dev',
    displayName: 'Mira Okafor',
    bio: 'Data engineer. PostgreSQL window functions are underrated magic.',
    githubUrl: 'https://github.com/mira-data',
  },
  {
    username: 'leo',
    email: 'leo@codecanvas.dev',
    displayName: 'Leo Varga',
    bio: 'Frontend lead. React hooks, TypeScript generics and accessible components.',
    githubUrl: 'https://github.com/leo-react',
    websiteUrl: 'https://leovarga.dev',
  },
  {
    username: 'demo',
    email: 'demo@codecanvas.dev',
    displayName: 'Demo Developer',
    bio: 'Exploring CodeCanvas. Fork everything!',
  },
];

/** A previous state of a snippet, replayed into `snippet_versions` before the current one. */
export interface SeedRevision {
  message: string;
  code?: string;
  html?: string;
  css?: string;
  js?: string;
}

export interface SeedSnippet {
  key: string;
  author: string;
  kind: 'SNIPPET' | 'COMPONENT';
  title: string;
  description: string;
  language: string;
  framework?: string;
  tags: string[];
  code?: string;
  html?: string;
  css?: string;
  js?: string;
  /** Older revisions, oldest first. The current content becomes the last version. */
  history?: SeedRevision[];
}

const BASE_CSS = `*{box-sizing:border-box;margin:0}
body{min-height:100vh;display:grid;place-items:center;background:#0b0d12;font-family:Inter,system-ui,sans-serif;color:#e6e8ee}`;

export const seedSnippets: SeedSnippet[] = [
  // --------------------------------------------------------------------- UI components
  {
    key: 'neon-button',
    author: 'nova',
    kind: 'COMPONENT',
    title: 'Neon Glow Button',
    description:
      'Cyberpunk button with a breathing neon glow, layered box-shadows and a light sweep on hover.',
    language: 'html',
    framework: 'vanilla',
    tags: ['button', 'neon', 'animation', 'css'],
    html: `<button class="neon">Launch Canvas</button>`,
    css: `${BASE_CSS}
.neon{position:relative;padding:18px 44px;font-size:18px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;
  color:#7df9ff;background:transparent;border:2px solid #7df9ff;border-radius:14px;cursor:pointer;overflow:hidden;
  text-shadow:0 0 8px #7df9ff;box-shadow:0 0 12px #7df9ff66,inset 0 0 12px #7df9ff33;animation:breathe 2.4s ease-in-out infinite;
  transition:color .25s,background .25s}
.neon::before{content:"";position:absolute;inset:0;background:linear-gradient(120deg,transparent,#ffffff55,transparent);transform:translateX(-120%);transition:transform .6s}
.neon:hover{background:#7df9ff;color:#0b0d12;text-shadow:none}
.neon:hover::before{transform:translateX(120%)}
@keyframes breathe{50%{box-shadow:0 0 28px #7df9ffaa,0 0 60px #7df9ff44,inset 0 0 18px #7df9ff55}}`,
    js: '',
    history: [
      {
        message: 'Initial neon button',
        html: `<button class="neon">Launch</button>`,
        css: `${BASE_CSS}
.neon{padding:16px 40px;font-size:18px;color:#7df9ff;background:transparent;border:2px solid #7df9ff;border-radius:12px;
  box-shadow:0 0 12px #7df9ff66;cursor:pointer}`,
        js: '',
      },
    ],
  },
  {
    key: 'glass-card',
    author: 'nova',
    kind: 'COMPONENT',
    title: 'Glassmorphism Profile Card',
    description:
      'Frosted-glass card floating over animated gradient blobs, built with backdrop-filter.',
    language: 'html',
    framework: 'vanilla',
    tags: ['glassmorphism', 'card', 'backdrop-filter', 'css'],
    html: `<div class="blob a"></div><div class="blob b"></div>
<article class="glass">
  <div class="avatar">NR</div>
  <h2>Nova Reyes</h2>
  <p>Motion & interface designer</p>
  <div class="stats"><span><b>128</b> snippets</span><span><b>4.2k</b> stars</span></div>
  <button>Follow</button>
</article>`,
    css: `${BASE_CSS}
body{overflow:hidden}
.blob{position:absolute;width:260px;height:260px;border-radius:50%;filter:blur(40px);opacity:.85;animation:float 8s ease-in-out infinite}
.a{background:#7c3aed;top:18%;left:22%}.b{background:#06b6d4;bottom:14%;right:20%;animation-delay:-4s}
@keyframes float{50%{transform:translate(40px,-30px) scale(1.1)}}
.glass{position:relative;width:280px;padding:28px;text-align:center;border-radius:24px;background:rgba(255,255,255,.08);
  border:1px solid rgba(255,255,255,.18);backdrop-filter:blur(18px) saturate(160%);box-shadow:0 20px 60px rgba(0,0,0,.35)}
.avatar{width:72px;height:72px;margin:0 auto 14px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:22px;
  background:linear-gradient(135deg,#a78bfa,#22d3ee);color:#0b0d12}
h2{font-size:20px}p{opacity:.7;font-size:14px;margin-top:4px}
.stats{display:flex;justify-content:space-around;margin:18px 0;font-size:13px;opacity:.85}
button{width:100%;padding:11px;border:0;border-radius:12px;font-weight:700;background:#fff;color:#0b0d12;cursor:pointer;transition:transform .2s}
button:hover{transform:translateY(-2px)}`,
    js: '',
  },
  {
    key: 'gradient-border',
    author: 'nova',
    kind: 'COMPONENT',
    title: 'Rotating Gradient Border Card',
    description:
      'Animated conic-gradient border using the CSS @property rule to interpolate an angle.',
    language: 'html',
    framework: 'vanilla',
    tags: ['gradient', 'border', 'card', 'css-houdini'],
    html: `<div class="card"><span class="tag">NEW</span><h3>Realtime Sync</h3><p>Every keystroke rendered live inside an isolated sandbox.</p></div>`,
    css: `${BASE_CSS}
@property --angle{syntax:"<angle>";initial-value:0deg;inherits:false}
.card{position:relative;width:300px;padding:28px;border-radius:20px;background:#12151c;isolation:isolate}
.card::before{content:"";position:absolute;inset:-2px;z-index:-1;border-radius:22px;
  background:conic-gradient(from var(--angle),#f472b6,#a78bfa,#22d3ee,#34d399,#f472b6);animation:spin 4s linear infinite}
.card::after{content:"";position:absolute;inset:-2px;z-index:-2;border-radius:22px;filter:blur(24px);opacity:.6;
  background:conic-gradient(from var(--angle),#f472b6,#a78bfa,#22d3ee,#34d399,#f472b6);animation:spin 4s linear infinite}
@keyframes spin{to{--angle:360deg}}
.tag{font-size:11px;font-weight:800;letter-spacing:.14em;color:#34d399}
h3{margin:10px 0 8px;font-size:22px}p{opacity:.7;line-height:1.5;font-size:14px}`,
    js: '',
  },
  {
    key: 'tilt-card',
    author: 'leo',
    kind: 'COMPONENT',
    title: '3D Tilt Card with Glare',
    description:
      'Card that tilts in 3D following the cursor, with a moving specular glare. ~20 lines of JS.',
    language: 'html',
    framework: 'vanilla',
    tags: ['3d', 'card', 'interaction', 'javascript'],
    html: `<div class="scene"><div class="tilt" id="card"><div class="glare"></div><h3>Hover me</h3><p>perspective + rotateX/Y</p></div></div>`,
    css: `${BASE_CSS}
.scene{perspective:900px}
.tilt{position:relative;width:280px;height:360px;border-radius:22px;padding:28px;display:flex;flex-direction:column;justify-content:flex-end;
  background:linear-gradient(160deg,#1e1b4b,#7c3aed 60%,#ec4899);box-shadow:0 30px 80px #7c3aed55;transform-style:preserve-3d;
  transition:transform .15s ease-out;overflow:hidden}
.tilt h3{font-size:28px;transform:translateZ(40px)}.tilt p{opacity:.8;transform:translateZ(30px)}
.glare{position:absolute;inset:0;background:radial-gradient(circle at var(--x,50%) var(--y,50%),rgba(255,255,255,.35),transparent 45%);pointer-events:none}`,
    js: `const card = document.getElementById('card');
card.addEventListener('mousemove', (e) => {
  const r = card.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width;
  const y = (e.clientY - r.top) / r.height;
  card.style.transform = 'rotateX(' + (0.5 - y) * 22 + 'deg) rotateY(' + (x - 0.5) * 22 + 'deg)';
  card.style.setProperty('--x', x * 100 + '%');
  card.style.setProperty('--y', y * 100 + '%');
});
card.addEventListener('mouseleave', () => { card.style.transform = 'rotateX(0) rotateY(0)'; });`,
  },
  {
    key: 'aurora-loader',
    author: 'nova',
    kind: 'COMPONENT',
    title: 'Aurora Orbit Loader',
    description: 'Pure CSS loader: three orbiting rings with staggered timing and an aurora glow.',
    language: 'html',
    framework: 'vanilla',
    tags: ['loader', 'spinner', 'animation', 'css'],
    html: `<div class="loader"><i></i><i></i><i></i></div>`,
    css: `${BASE_CSS}
.loader{position:relative;width:120px;height:120px;filter:drop-shadow(0 0 18px #22d3ee88)}
.loader i{position:absolute;inset:0;border-radius:50%;border:3px solid transparent;animation:orbit 1.6s cubic-bezier(.6,.2,.4,.8) infinite}
.loader i:nth-child(1){border-top-color:#22d3ee}
.loader i:nth-child(2){inset:14px;border-right-color:#a78bfa;animation-duration:2.1s;animation-direction:reverse}
.loader i:nth-child(3){inset:28px;border-bottom-color:#f472b6;animation-duration:1.2s}
@keyframes orbit{to{transform:rotate(360deg)}}`,
    js: '',
  },
  {
    key: 'day-night-toggle',
    author: 'leo',
    kind: 'COMPONENT',
    title: 'Day / Night Toggle Switch',
    description:
      'Accessible theme switch (role="switch") morphing a sun into a crescent moon with stars.',
    language: 'html',
    framework: 'vanilla',
    tags: ['toggle', 'switch', 'dark-mode', 'a11y'],
    html: `<button class="toggle" role="switch" aria-checked="false" aria-label="Dark mode"><span class="knob"></span><span class="stars">✦ · ✧</span></button>`,
    css: `${BASE_CSS}
.toggle{position:relative;width:120px;height:56px;border-radius:999px;border:0;cursor:pointer;background:linear-gradient(135deg,#7dd3fc,#38bdf8);
  transition:background .5s;box-shadow:inset 0 3px 8px #0003}
.toggle[aria-checked="true"]{background:linear-gradient(135deg,#1e1b4b,#312e81)}
.knob{position:absolute;top:6px;left:6px;width:44px;height:44px;border-radius:50%;background:#fde047;box-shadow:0 0 18px #fde047aa;
  transition:transform .5s cubic-bezier(.7,-.4,.3,1.4),background .5s,box-shadow .5s}
.toggle[aria-checked="true"] .knob{transform:translateX(64px);background:#e2e8f0;box-shadow:inset -10px -4px 0 #cbd5e1,0 0 18px #e2e8f055}
.stars{position:absolute;left:18px;top:16px;color:#fff;opacity:0;transition:opacity .5s;letter-spacing:4px}
.toggle[aria-checked="true"] .stars{opacity:1}`,
    js: `const toggle = document.querySelector('.toggle');
toggle.addEventListener('click', () => {
  const on = toggle.getAttribute('aria-checked') === 'true';
  toggle.setAttribute('aria-checked', String(!on));
});`,
  },
  {
    key: 'magnetic-button',
    author: 'demo',
    kind: 'COMPONENT',
    title: 'Magnetic Hover Button',
    description: 'A button that is magnetically attracted to the cursor, with a ripple on click.',
    language: 'html',
    framework: 'vanilla',
    tags: ['button', 'interaction', 'javascript', 'microinteraction'],
    html: `<button class="magnet" id="m">Get started →</button>`,
    css: `${BASE_CSS}
.magnet{position:relative;overflow:hidden;padding:20px 42px;border:0;border-radius:999px;font-size:17px;font-weight:700;cursor:pointer;
  color:#0b0d12;background:linear-gradient(135deg,#34d399,#22d3ee);box-shadow:0 12px 40px #22d3ee55;transition:transform .2s ease-out}
.ripple{position:absolute;border-radius:50%;background:#fff8;transform:scale(0);animation:ripple .6s linear}
@keyframes ripple{to{transform:scale(4);opacity:0}}`,
    js: `const m = document.getElementById('m');
document.addEventListener('mousemove', (e) => {
  const r = m.getBoundingClientRect();
  const dx = e.clientX - (r.left + r.width / 2);
  const dy = e.clientY - (r.top + r.height / 2);
  const near = Math.hypot(dx, dy) < 160;
  m.style.transform = near ? 'translate(' + dx * 0.25 + 'px,' + dy * 0.25 + 'px)' : 'translate(0,0)';
});
m.addEventListener('click', (e) => {
  const r = m.getBoundingClientRect();
  const s = document.createElement('span');
  const size = Math.max(r.width, r.height);
  s.className = 'ripple';
  s.style.cssText = 'width:' + size + 'px;height:' + size + 'px;left:' + (e.clientX - r.left - size / 2) + 'px;top:' + (e.clientY - r.top - size / 2) + 'px';
  m.appendChild(s);
  setTimeout(() => s.remove(), 600);
});`,
  },

  // --------------------------------------------------------------------- Code snippets
  {
    key: 'cpp-concepts',
    author: 'kai',
    kind: 'SNIPPET',
    title: 'C++20 Concepts: Type-safe Statistics',
    description:
      'Constrain generic functions with concepts and ranges instead of SFINAE. Clear errors, zero overhead.',
    language: 'cpp',
    framework: 'cpp20',
    tags: ['cpp20', 'concepts', 'ranges', 'templates'],
    code: `#include <concepts>
#include <iostream>
#include <numeric>
#include <ranges>
#include <vector>

template <typename T>
concept Arithmetic = std::integral<T> || std::floating_point<T>;

template <std::ranges::input_range R>
  requires Arithmetic<std::ranges::range_value_t<R>>
constexpr double mean(R&& values) {
  double sum = 0.0;
  std::size_t count = 0;
  for (auto v : values) { sum += v; ++count; }
  return count == 0 ? 0.0 : sum / static_cast<double>(count);
}

int main() {
  std::vector<int> scores{72, 88, 95, 61, 79, 100};

  auto passed = scores | std::views::filter([](int s) { return s >= 75; })
                       | std::views::transform([](int s) { return s * 1.1; });

  std::cout << "mean(all)    = " << mean(scores) << '\\n';
  std::cout << "mean(passed) = " << mean(passed) << '\\n';
  // mean(std::vector<std::string>{}); // error: constraints not satisfied
}`,
    history: [
      {
        message: 'First draft with SFINAE',
        code: `#include <type_traits>
#include <vector>

template <typename T, typename = std::enable_if_t<std::is_arithmetic_v<T>>>
double mean(const std::vector<T>& values) {
  double sum = 0.0;
  for (auto v : values) sum += v;
  return values.empty() ? 0.0 : sum / values.size();
}`,
      },
    ],
  },
  {
    key: 'cpp-constexpr-hash',
    author: 'kai',
    kind: 'SNIPPET',
    title: 'Compile-time String Switch (constexpr FNV-1a)',
    description:
      'Hash strings at compile time to switch on them. Uses consteval and a user-defined literal.',
    language: 'cpp',
    framework: 'cpp20',
    tags: ['cpp20', 'constexpr', 'hashing', 'metaprogramming'],
    code: `#include <cstdint>
#include <iostream>
#include <string_view>

consteval std::uint64_t operator""_h(const char* s, std::size_t n) {
  std::uint64_t hash = 14695981039346656037ull;          // FNV offset basis
  for (std::size_t i = 0; i < n; ++i) {
    hash ^= static_cast<unsigned char>(s[i]);
    hash *= 1099511628211ull;                            // FNV prime
  }
  return hash;
}

constexpr std::uint64_t fnv1a(std::string_view s) {
  std::uint64_t hash = 14695981039346656037ull;
  for (unsigned char c : s) { hash ^= c; hash *= 1099511628211ull; }
  return hash;
}

void dispatch(std::string_view command) {
  switch (fnv1a(command)) {
    case "build"_h:  std::cout << "Compiling...\\n"; break;
    case "test"_h:   std::cout << "Running tests...\\n"; break;
    case "deploy"_h: std::cout << "Shipping it!\\n"; break;
    default:         std::cout << "Unknown command\\n";
  }
}

int main() { dispatch("test"); }`,
  },
  {
    key: 'sql-top-n',
    author: 'mira',
    kind: 'SNIPPET',
    title: 'Top-N per Group with Window Functions',
    description:
      'Best 3 products per category using ROW_NUMBER() OVER (PARTITION BY ...). No self-joins needed.',
    language: 'sql',
    framework: 'postgresql',
    tags: ['sql', 'postgresql', 'window-functions', 'analytics'],
    code: `-- Top 3 best-selling products in every category during the last 30 days
WITH sales AS (
  SELECT p.category,
         p.name,
         SUM(oi.quantity * oi.unit_price) AS revenue
  FROM order_items oi
  JOIN products p ON p.id = oi.product_id
  JOIN orders   o ON o.id = oi.order_id
  WHERE o.created_at >= now() - interval '30 days'
  GROUP BY p.category, p.name
),
ranked AS (
  SELECT *,
         ROW_NUMBER() OVER (PARTITION BY category ORDER BY revenue DESC) AS rank,
         ROUND(100.0 * revenue / SUM(revenue) OVER (PARTITION BY category), 1) AS share_pct
  FROM sales
)
SELECT category, rank, name, revenue, share_pct
FROM ranked
WHERE rank <= 3
ORDER BY category, rank;`,
  },
  {
    key: 'sql-recursive-cte',
    author: 'mira',
    kind: 'SNIPPET',
    title: 'Threaded Comments with a Recursive CTE',
    description:
      'Walk an adjacency list of replies and return each comment with its depth and materialised path.',
    language: 'sql',
    framework: 'postgresql',
    tags: ['sql', 'recursive-cte', 'trees', 'postgresql'],
    code: `WITH RECURSIVE thread AS (
  -- Anchor: top-level comments of the post
  SELECT id, parent_id, body, author_id, created_at,
         0 AS depth,
         ARRAY[id] AS path
  FROM comments
  WHERE post_id = $1 AND parent_id IS NULL

  UNION ALL

  -- Recursive step: replies of the rows found so far
  SELECT c.id, c.parent_id, c.body, c.author_id, c.created_at,
         t.depth + 1,
         t.path || c.id
  FROM comments c
  JOIN thread t ON c.parent_id = t.id
  WHERE t.depth < 10            -- safety net against cycles
)
SELECT repeat('  ', depth) || body AS indented_body, depth, created_at
FROM thread
ORDER BY path;`,
  },
  {
    key: 'use-debounce',
    author: 'leo',
    kind: 'SNIPPET',
    title: 'useDebounce Hook (TypeScript)',
    description:
      'Generic React hook that delays a fast-changing value. Perfect for search-as-you-type.',
    language: 'typescript',
    framework: 'react',
    tags: ['react', 'hooks', 'typescript', 'performance'],
    code: `import { useEffect, useState } from 'react';

/**
 * Returns \`value\` only after it stopped changing for \`delay\` ms.
 */
export function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer); // cancel if value changes again
  }, [value, delay]);

  return debounced;
}

// Usage
function SearchBox() {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 250);

  useEffect(() => {
    if (debouncedQuery) void fetch('/api/search?q=' + encodeURIComponent(debouncedQuery));
  }, [debouncedQuery]);

  return <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search..." />;
}`,
  },
  {
    key: 'use-local-storage',
    author: 'leo',
    kind: 'SNIPPET',
    title: 'useLocalStorage with Cross-tab Sync',
    description:
      'Persist React state in localStorage, typed, SSR-safe and synchronised between browser tabs.',
    language: 'typescript',
    framework: 'react',
    tags: ['react', 'hooks', 'localstorage', 'typescript'],
    code: `import { useCallback, useEffect, useState } from 'react';

export function useLocalStorage<T>(key: string, initial: T) {
  const read = useCallback((): T => {
    if (typeof window === 'undefined') return initial;
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  }, [key, initial]);

  const [value, setValue] = useState<T>(read);

  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const resolved = next instanceof Function ? next(prev) : next;
        window.localStorage.setItem(key, JSON.stringify(resolved));
        return resolved;
      });
    },
    [key],
  );

  // The "storage" event fires in *other* tabs when this key changes.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === key && setValue(read());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key, read]);

  return [value, update] as const;
}`,
  },
  {
    key: 'python-ttl-cache',
    author: 'mira',
    kind: 'SNIPPET',
    title: 'LRU Cache Decorator with TTL',
    description: 'Like functools.lru_cache but entries expire. OrderedDict gives O(1) eviction.',
    language: 'python',
    framework: 'stdlib',
    tags: ['python', 'caching', 'decorators', 'performance'],
    code: `import time
from collections import OrderedDict
from functools import wraps


def ttl_cache(maxsize: int = 128, ttl: float = 60.0):
    """Memoize a function; entries expire after \`ttl\` seconds."""

    def decorator(fn):
        store: OrderedDict = OrderedDict()

        @wraps(fn)
        def wrapper(*args, **kwargs):
            key = (args, tuple(sorted(kwargs.items())))
            now = time.monotonic()
            if key in store:
                value, expires_at = store.pop(key)
                if expires_at > now:
                    store[key] = (value, expires_at)  # move to the end (most recent)
                    return value
            value = fn(*args, **kwargs)
            store[key] = (value, now + ttl)
            if len(store) > maxsize:
                store.popitem(last=False)  # evict least recently used
            return value

        wrapper.cache_clear = store.clear
        return wrapper

    return decorator


@ttl_cache(maxsize=256, ttl=30)
def fetch_exchange_rate(currency: str) -> float:
    time.sleep(1)  # pretend this is a slow HTTP call
    return {"EUR": 0.92, "GBP": 0.79}.get(currency, 1.0)`,
  },
  {
    key: 'bash-strict',
    author: 'kai',
    kind: 'SNIPPET',
    title: 'Bulletproof Bash Script Template',
    description:
      'Strict mode, cleanup traps, colored logging and argument parsing. Start every script here.',
    language: 'bash',
    framework: 'posix',
    tags: ['bash', 'shell', 'devops', 'template'],
    code: `#!/usr/bin/env bash
set -Eeuo pipefail            # exit on error, unset vars and failed pipes
IFS=$'\\n\\t'

readonly SCRIPT_DIR="$(cd -- "$(dirname -- "\${BASH_SOURCE[0]}")" && pwd)"
TMP_DIR="$(mktemp -d)"

log()  { printf '\\033[1;34m[info]\\033[0m %s\\n' "$*"; }
warn() { printf '\\033[1;33m[warn]\\033[0m %s\\n' "$*" >&2; }
die()  { printf '\\033[1;31m[fail]\\033[0m %s\\n' "$*" >&2; exit 1; }

cleanup() { rm -rf -- "$TMP_DIR"; }
trap cleanup EXIT
trap 'die "Error on line $LINENO"' ERR

usage() { echo "Usage: $0 [-v] -e <environment>"; exit 2; }

VERBOSE=false; ENVIRONMENT=""
while getopts ":ve:" opt; do
  case "$opt" in
    v) VERBOSE=true ;;
    e) ENVIRONMENT="$OPTARG" ;;
    *) usage ;;
  esac
done
[[ -z "$ENVIRONMENT" ]] && usage

log "Deploying to $ENVIRONMENT from $SCRIPT_DIR"
$VERBOSE && log "Working directory: $TMP_DIR"`,
  },
];

export interface SeedCollection {
  owner: string;
  name: string;
  description: string;
  snippets: string[];
}

export const seedCollections: SeedCollection[] = [
  {
    owner: 'nova',
    name: 'CSS Buttons',
    description: 'Buttons that people actually want to click.',
    snippets: ['neon-button', 'magnetic-button', 'day-night-toggle'],
  },
  {
    owner: 'nova',
    name: 'Motion & Cards',
    description: 'Cards, loaders and anything that moves.',
    snippets: ['glass-card', 'gradient-border', 'tilt-card', 'aurora-loader'],
  },
  {
    owner: 'kai',
    name: 'C++ Algorithms',
    description: 'Modern C++ patterns I keep coming back to.',
    snippets: ['cpp-concepts', 'cpp-constexpr-hash'],
  },
  {
    owner: 'mira',
    name: 'SQL Recipes',
    description: 'PostgreSQL queries for analytics and trees.',
    snippets: ['sql-top-n', 'sql-recursive-cte'],
  },
  {
    owner: 'demo',
    name: 'React Toolkit',
    description: 'Hooks worth copying into every project.',
    snippets: ['use-debounce', 'use-local-storage', 'tilt-card'],
  },
];

/** [follower, following] pairs. */
export const seedFollows: Array<[string, string]> = [
  ['demo', 'nova'],
  ['demo', 'kai'],
  ['demo', 'leo'],
  ['leo', 'nova'],
  ['nova', 'leo'],
  ['kai', 'mira'],
  ['mira', 'kai'],
  ['mira', 'nova'],
  ['leo', 'kai'],
  ['nova', 'mira'],
];

/** snippet key -> usernames that liked it. */
export const seedLikes: Record<string, string[]> = {
  'neon-button': ['kai', 'mira', 'leo', 'demo'],
  'glass-card': ['leo', 'demo', 'mira', 'kai'],
  'gradient-border': ['leo', 'demo', 'kai'],
  'tilt-card': ['nova', 'demo', 'mira'],
  'aurora-loader': ['demo', 'leo'],
  'day-night-toggle': ['nova', 'demo'],
  'magnetic-button': ['nova', 'leo'],
  'cpp-concepts': ['mira', 'demo', 'leo'],
  'cpp-constexpr-hash': ['mira', 'nova'],
  'sql-top-n': ['kai', 'demo', 'leo'],
  'sql-recursive-cte': ['kai'],
  'use-debounce': ['nova', 'demo', 'kai', 'mira'],
  'use-local-storage': ['nova', 'demo'],
  'python-ttl-cache': ['kai', 'leo'],
  'bash-strict': ['mira', 'demo', 'leo'],
};

export const seedComments: Array<{ snippet: string; author: string; body: string }> = [
  {
    snippet: 'neon-button',
    author: 'leo',
    body: 'That light sweep on hover is so smooth. Stealing it for our landing page.',
  },
  { snippet: 'neon-button', author: 'kai', body: 'Pure CSS and still this pretty. Respect.' },
  {
    snippet: 'glass-card',
    author: 'demo',
    body: 'backdrop-filter + saturate is the secret sauce. Thanks for sharing!',
  },
  {
    snippet: 'tilt-card',
    author: 'nova',
    body: 'Tip: add `will-change: transform` for even smoother tilting on low-end devices.',
  },
  {
    snippet: 'cpp-concepts',
    author: 'mira',
    body: 'The compiler error with concepts is SO much better than the SFINAE wall of text.',
  },
  {
    snippet: 'sql-top-n',
    author: 'kai',
    body: 'Window functions are criminally underused. Great example.',
  },
  {
    snippet: 'use-debounce',
    author: 'demo',
    body: 'Clean and generic. Exactly what I needed for my search bar.',
  },
  {
    snippet: 'bash-strict',
    author: 'leo',
    body: 'set -Eeuo pipefail should be the default in every script.',
  },
];

/** A fork created during seeding so the "forked from" UI has something to show. */
export const seedForks: Array<{ snippet: string; by: string }> = [
  { snippet: 'neon-button', by: 'demo' },
  { snippet: 'use-debounce', by: 'kai' },
];
