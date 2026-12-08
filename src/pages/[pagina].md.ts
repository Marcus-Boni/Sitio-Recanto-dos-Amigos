// /sobre.md, /contato.md, /privacidade.md: as páginas de apoio em Markdown, para agentes.
import type { APIRoute } from 'astro';
import { pages, type Page } from '@/data/pages';
import { markdownResponse, pageMarkdown } from '@/lib/markdown';

export function getStaticPaths() {
  return pages.map((page) => ({ params: { pagina: page.slug }, props: { page } }));
}

export const GET: APIRoute = ({ props }) => markdownResponse(pageMarkdown((props as { page: Page }).page));
