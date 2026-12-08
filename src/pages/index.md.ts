// /index.md: a página inicial em Markdown, para agentes.
import type { APIRoute } from 'astro';
import { homeMarkdown, markdownResponse } from '@/lib/markdown';

export const GET: APIRoute = ({ site }) => markdownResponse(homeMarkdown(site!));
