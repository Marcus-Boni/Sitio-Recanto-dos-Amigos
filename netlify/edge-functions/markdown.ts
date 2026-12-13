// Negociação de conteúdo para agentes de IA (acceptmarkdown.com): quem pede Accept: text/markdown
// recebe a cópia .md da página (gerada no build) e, num endereço que não existe, um 404 em Markdown.
// Só roda quando o pedido menciona text/markdown; navegadores nunca passam por aqui.

type Context = { next: () => Promise<Response>; site: { url?: string } };

// q de text/markdown contra o de text/html. Empate fica com Markdown: o cliente o citou de propósito.
function prefersMarkdown(accept: string) {
  let markdown = 0;
  let html = 0;
  for (const part of accept.toLowerCase().split(',')) {
    const [type, ...params] = part.split(';').map((s) => s.trim());
    const q = params.find((p) => p.startsWith('q='));
    const weight = q ? Number(q.slice(2)) || 0 : 1;
    if (type === 'text/markdown') markdown = Math.max(markdown, weight);
    if (type === 'text/html') html = Math.max(html, weight);
  }
  return markdown > 0 && markdown >= html;
}

const markdown = (body: string, status: number, canonical?: string) =>
  new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      Vary: 'Accept',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=0, must-revalidate',
      ...(canonical ? { Link: `<${canonical}>; rel="canonical"` } : {}),
    },
  });

export default async (request: Request, context: Context) => {
  if (!prefersMarkdown(request.headers.get('accept') ?? '')) return;

  const { origin, pathname } = new URL(request.url);
  const slug = pathname.replace(/\/+$/, '') || '/index';
  // Só endereços de um segmento (/sobre). Um caminho como //outro.site/x viraria um fetch para
  // fora do domínio, e o conteúdo alheio sairia com a cara do sítio.
  const copy = /^\/[a-z0-9-]+$/.test(slug) ? await fetch(`${origin}${slug}.md`, { redirect: 'manual' }) : undefined;
  if (copy?.ok) {
    const path = slug === '/index' ? '/' : `${slug}/`;
    const canonical = context.site.url ? `${context.site.url.replace(/\/$/, '')}${path}` : undefined;
    return markdown(await copy.text(), 200, canonical);
  }

  // Sem cópia .md: se a página existe, segue em HTML; se não existe, o 404 vai em Markdown.
  const page = await context.next();
  if (page.status !== 404) return page;
  const notFound = await fetch(`${origin}/404.md`, { redirect: 'manual' });
  return markdown(notFound.ok ? await notFound.text() : '# Página não encontrada (404)\n', 404);
};

export const config = {
  path: '/*',
  // Arquivos (com extensão), build, painel admin, links curtos e API ficam de fora: só páginas públicas passam aqui.
  excludedPath: ['/*.*', '/_astro/*', '/admin', '/admin/*', '/api/*', '/r/*'],
  header: { accept: 'text/markdown' },
};
