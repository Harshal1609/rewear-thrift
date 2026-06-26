import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type RouteName =
  | 'today'
  | 'plan'
  | 'subjects'
  | 'subject'
  | 'chapter'
  | 'learn'
  | 'flashcards'
  | 'quiz'
  | 'tests'
  | 'tutor'
  | 'progress'
  | 'report'
  | 'settings'
  | 'onboarding';

export interface Route {
  name: RouteName;
  param?: string;
}

interface RouterCtx {
  route: Route;
  navigate: (name: RouteName, param?: string) => void;
}

const Ctx = createContext<RouterCtx | null>(null);

function parseHash(): Route {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [name, param] = raw.split('/');
  if (!name) return { name: 'today' };
  return { name: name as RouteName, param: param ? decodeURIComponent(param) : undefined };
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<Route>(parseHash);

  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = (name: RouteName, param?: string) => {
    const hash = param ? `#/${name}/${encodeURIComponent(param)}` : `#/${name}`;
    if (window.location.hash !== hash) window.location.hash = hash;
    else setRoute({ name, param });
    const main = document.getElementById('main-scroll');
    if (main) main.scrollTo({ top: 0 });
  };

  return <Ctx.Provider value={{ route, navigate }}>{children}</Ctx.Provider>;
}

export function useRouter(): RouterCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useRouter must be used within RouterProvider');
  return ctx;
}
