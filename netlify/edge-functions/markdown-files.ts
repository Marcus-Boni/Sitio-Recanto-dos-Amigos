// As cópias .md (para agentes) saem como Markdown e apontam a página HTML como canônica,
// para o buscador não indexar duas versões do mesmo conteúdo.

type Context = { next: () => Promise<Response>; site: { url?: string } };

export default async (request: Request, context: Context) => {
  const response = await context.next();
  if (!response.ok) return response;

  const { pathname } = new URL(request.url);
  response.headers.set('Content-Type', 'text/markdown; charset=utf-8');
  // /index.md → /, /sobre.md → /sobre/. Só nomes simples: nada que aponte o canonical para outro host.
  const name = pathname.match(/^\/([a-z0-9-]+)\.md$/)?.[1];
  if (context.site.url && name && name !== '404') {
    const page = name === 'index' ? '/' : `/${name}/`;
    response.headers.set('Link', `<${context.site.url.replace(/\/$/, '')}${page}>; rel="canonical"`);
  }
  return response;
};

export const config = { path: '/*.md' };
