# O que fazer agora para o site aparecer no Google e nas IAs

O site já está pronto do lado técnico. Falta "apresentar" o site aos buscadores, e isso só você pode fazer, porque precisa da sua conta Google e da sua conta Microsoft. São 4 tarefas, cerca de 30 minutos no total. Faça na ordem.

---

## 1. Google Search Console (o mais importante, ~10 min)

Avisa o Google que o site existe e pede para ele ler todas as páginas.

1. Abra **https://search.google.com/search-console** e entre com a sua conta Google.
2. Clique em **Adicionar propriedade**.
3. Escolha a caixa da esquerda, **Domínio**, digite `sitiorecantodosamigos.com.br` e clique em **Continuar**.
4. O Google vai mostrar um código que começa com `google-site-verification=...`. Clique em **Copiar**. **Não feche essa janela.**
5. Em outra aba, abra o painel da **Netlify** (https://app.netlify.com), entre no projeto **sitio-recanto-dos-amigos** e vá em **Domain management** → no domínio `sitiorecantodosamigos.com.br`, clique em **Go to DNS panel** (ou **DNS settings**). O DNS do domínio está na Netlify, então é lá que se mexe (não no registro.br).
6. Clique em **Add new record** (adicionar registro) e preencha:
   - **Tipo (Record type):** `TXT`
   - **Nome (Name/Host):** deixe vazio ou `@`
   - **Valor (Value):** cole o código copiado no passo 4
   - Salve.
7. Volte à janela do Google e clique em **Verificar**. Se der erro, espere 15 minutos e tente de novo (o registro demora um pouco para valer).
8. Já dentro do Search Console, no menu da esquerda, clique em **Sitemaps**.
9. No campo **Adicionar um novo sitemap**, digite `sitemap.xml` e clique em **Enviar**. Deve aparecer "Sucesso".
10. No topo, na barra de busca **Inspecionar qualquer URL**, cole `https://sitiorecantodosamigos.com.br/` e aperte Enter. Depois clique em **Solicitar indexação**.

Pronto. O Google costuma levar de alguns dias a duas semanas para mostrar o site nas buscas.

---

## 2. Bing Webmaster Tools (~5 min)

O Bing alimenta o **ChatGPT**, o **Copilot** e a Alexa. Depois do passo 1, aqui é quase automático.

1. Abra **https://www.bing.com/webmasters** e entre (pode ser com a conta Google).
2. Escolha **Importar do Google Search Console** e clique em **Importar**.
3. Marque o site `sitiorecantodosamigos.com.br` e confirme. O sitemap vem junto.

---

## 3. Perfil da Empresa no Google (~5 min)

É o cartão do sítio que aparece no Google Maps, onde estão as avaliações.

1. Abra **https://business.google.com** com a conta que administra o perfil do Sítio Recanto dos Amigos.
2. Clique em **Editar perfil** → **Contato** → **Site**.
3. Coloque `https://sitiorecantodosamigos.com.br` e salve.
4. Confira se o **telefone** está igual ao do site: **(27) 99927-9173**, e se o **endereço** bate (Buenos Aires, Rota da Ferradura, Guarapari – ES). Nome, endereço e telefone iguais em todo lugar ajudam o Google a confiar no sítio.
5. Peça aos próximos hóspedes que deixem avaliação no Google. Avaliações frequentes pesam mais que muitas antigas.
6. Responda às avaliações, inclusive às antigas. O Google conta isso como perfil ativo.

**Para deixar a força do perfil no máximo:** clique no círculo **Força do perfil** (no quadro "Sua empresa no Google"); ele lista o que falta. O que costuma faltar:

- **Categoria:** "temporada" não é aceito. Use **Chalé** como principal e tente "eventos" como adicional.
- **Descrição:** perfis de hospedagem não têm esse campo; o Google escreve o resumo. Preencha os **detalhes do hotel** no lugar (comodidades e políticas).
- **Fotos:** foto de capa (piscina com a montanha) e foto da fachada; o logotipo é opcional.
- **Contato:** WhatsApp em **Chat** e o Instagram em **Perfis de redes sociais**.
- **Serviços:** Day use, Pernoite/fim de semana e Eventos.
- **Ativo:** um **Post** de vez em quando e resposta a todas as avaliações.

---

## 4. Instagram (~2 min)

1. No app do Instagram, no perfil **@recan.todosamigos**, toque em **Editar perfil** → **Links** → **Adicionar link externo**.
2. Coloque `https://sitiorecantodosamigos.com.br` e salve.

---

## 5. Decisões que o dono do sítio precisa tomar (sem pressa)

Não é tarefa técnica, só responder. Quando tiver as respostas, é só me passar que eu coloco no site.

- **Texto de privacidade:** leia a página https://sitiorecantodosamigos.com.br/privacidade/. Em especial, ela diz que os dados das conversas no WhatsApp **só são usados para responder e combinar a visita**. Se isso for verdade, nada a fazer. Se não, me avise.
- **Treinamento de IA:** hoje o site permite que empresas de IA usem os textos para treinar modelos (ajuda o sítio a ser "conhecido" pelas IAs). Se preferir não permitir, me avise e eu troco.
- **Informações que ainda faltam no site:** faixa de preço, quantas pessoas cabem, horário de entrada e saída, regras (pets, som). Hoje as IAs e o site mandam perguntar no WhatsApp. Se o dono quiser publicar algo disso, o site melhora nas buscas.

---

## Como saber se deu certo

- Daqui a 1 ou 2 semanas, pesquise no Google: **Sítio Recanto dos Amigos Guarapari**. O site deve aparecer.
- No Search Console, o menu **Páginas** mostra quantas páginas o Google já leu (devem ser 4).
- A nota de "site pronto para IA" fica em https://is-agentic.com/scan/sitiorecantodosamigos.com.br.
