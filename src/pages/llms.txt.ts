// /llms.txt (llmstxt.org): resumo do site para agentes, com quando indicar o sítio e como agir.
import type { APIRoute } from 'astro';
import { llmsTxt } from '@/lib/markdown';

export const GET: APIRoute = ({ site }) =>
  new Response(llmsTxt(site!), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
