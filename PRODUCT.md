# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Dois públicos com o mesmo peso:

- Famílias e grupos de amigos da região (Grande Vitória, Guarapari) procurando um dia ou um fim de semana na natureza perto de casa.
- Turistas de fora do Espírito Santo que vêm para a região e procuram onde passar o dia, ficar ou fazer um evento.

Em comum: decidem em grupo, muitas vezes pelo celular e por link compartilhado no WhatsApp, e querem ver o lugar de verdade (fotos, estrutura, localização) antes de chamar.

## Product Purpose

Site do Sítio Recanto dos Amigos, sítio para alugar em Buenos Aires, interior de Guarapari (ES). O site existe para levar o visitante a chamar o dono no WhatsApp e consultar datas e valores. Sucesso é conversa iniciada no WhatsApp.

## Positioning

Um sítio com a montanha de vista e o rio no quintal: riacho no quintal com caminho de pedras iluminado, a montanha de granito de pano de fundo, piscina adulto e infantil, quiosque com churrasqueira (Nosso Cantinho) e uma casa com duas suítes novas. A vista da montanha e o acesso ao rio são o diferencial citado pelos próprios hóspedes.

## Operating Context

- Modalidades de locação: day use (só o dia), pernoite/fim de semana usando a casa, e eventos.
- Todo fechamento é feito pelo WhatsApp (27) 99927-9173; não há reserva nem pagamento online.
- Contatos oficiais: WhatsApp/telefone e Instagram @recan.todosamigos. Não há e-mail; não publicar um endereço até existir caixa ativa.
- Avaliações públicas no Google (link em `src/data/site.ts`).

## Capabilities and Constraints

- Landing de página única em Astro + React (ilhas), Tailwind, shadcn/ui, GSAP/Lenis/Motion, mais páginas de apoio em texto corrido (Sobre, Contato, Privacidade). Conteúdo centralizado em `src/data/site.ts` e `src/data/pages.ts`.
- Legível por agentes de IA: `llms.txt`, cópia em Markdown de cada página, negociação `Accept: text/markdown` (edge function na Netlify) e JSON-LD. O que o dono não decidiu fica de fora também ali.
- Estrutura confirmada: piscina adulto e infantil, churrasqueira no quiosque, riacho, gramado e parquinho, área gourmet, chuveirões e banheiros externos, horta orgânica, estacionamento, Wi-Fi; casa de dois andares com 2 suítes com banheiro, sala, cozinha equipada, varanda, TV a cabo.
- Em aberto (decisão do dono, não inventar): capacidade máxima, faixa de preço, horários de entrada e saída, regras da casa (pets, som, etc.), condições para eventos.
- Domínio: sitiorecantodosamigos.com.br (registro.br), hospedado na Netlify.

## Brand Commitments

- Nome: Sítio Recanto dos Amigos (curto: Recanto dos Amigos). Não traduzir.
- Voz: português do Brasil, próxima e concreta, falando com o grupo ("Qual vai ser o dia de vocês?"). Descreve o que existe, sem superlativos vazios.
- O site antigo (`../Sitio-Recanto-dos-Amigos`) é fonte só de dados; nenhum elemento visual dele deve ser reaproveitado.

## Evidence on Hand

- 13 fotos reais do sítio em `src/assets/photos/` (piscina, quiosque, riacho à noite, casa, cômodos).
- 4 depoimentos reais do Google em `src/data/site.ts`, com nome e data.
- Endereço e coordenadas: Buenos Aires, Rota da Ferradura, próximo ao Sítio Riacho das Pedras, Guarapari/ES, CEP 29200-000.
- Ausentes e proibidos de fabricar: nota média ou número de avaliações, preços, capacidade, prêmios, menções na imprensa.

## Product Principles

1. Toda página termina num caminho curto até o WhatsApp; nenhuma outra ação compete com ele.
2. Mostrar o lugar real: fotos do sítio e palavras dos hóspedes, nunca imagens ou números genéricos.
3. Dizer só o que é verdade hoje; o que o dono não decidiu fica de fora, não aproximado.
4. Funcionar bem no celular e num link compartilhado, porque é assim que o grupo decide.

## Accessibility & Inclusion

WCAG 2.2 AA como piso: foco visível em todo controle, conteúdo acessível por teclado e leitor de tela mesmo antes das animações de rolagem, e versão estática completa para quem pede movimento reduzido.
