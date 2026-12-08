// /404.md: o corpo do erro 404 em Markdown, que a edge function devolve a quem pede text/markdown.
import type { APIRoute } from 'astro';
import { markdownResponse, notFoundMarkdown } from '@/lib/markdown';

export const GET: APIRoute = ({ site }) => markdownResponse(notFoundMarkdown(site!));
