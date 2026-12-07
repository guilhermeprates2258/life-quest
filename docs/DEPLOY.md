# Publicar o Life Quest de graça

O Life Quest é publicado como **app instalável (PWA)**:
- funciona no iPhone e no Android;
- abre em tela cheia, travado em pé, com ícone próprio;
- não custa nada.

Você cria duas contas gratuitas e conecta o repositório; o resto já está pronto no código.

| Peça | Serviço | Custo |
|---|---|---|
| App (Next.js) | Vercel, plano Hobby (uso pessoal e não comercial, como um projeto de curso) | grátis |
| Banco (PostgreSQL) | Neon, plano Free (tem `btree_gist` e `citext`, que o app usa) | grátis |
| Instalação no celular | Safari: "Adicionar à Tela de Início"; Chrome: "Instalar app" | grátis |
| IA | desligada: as perguntas usam as regras do próprio app | grátis |

## Uma vez só (cerca de 15 minutos)

1. **Banco (Neon).** Crie uma conta em neon.com e um projeto com Postgres 16 ou 17, na região "São Paulo" se houver, senão a mais próxima. A Neon mostra duas strings de conexão:
   - a **pooled**, que vai em `DATABASE_URL`;
   - a **direct**, que vai em `DATABASE_URL_UNPOOLED`.

   Se você conectar a Neon pela integração da própria Vercel (Storage → Neon), as duas variáveis já são criadas sozinhas.
2. **App (Vercel).** Crie uma conta em vercel.com entrando com o GitHub e faça **Add New → Project** com o repositório `life-quest`. O plano Hobby aceita repositório privado.
3. **Variáveis** (Settings → Environment Variables):
   - `DATABASE_URL`: a string *pooled* da Neon.
   - `DATABASE_URL_UNPOOLED`: a string *direct* da Neon. As migrações rodam por ela.
   - **Não** crie `ANTHROPIC_API_KEY`. Sem ela, nada do que a pessoa escreve sai do app, e os textos de privacidade dizem isso.
   - **Não** crie `LQ_INSECURE_COOKIE`; ela é só para testes locais em http.
4. **Build.** Em Settings → Build & Deployment, use **Build Command** `npm run vercel-build`. Esse comando:
   - aplica as migrações no banco;
   - monta o jogo;
   - compila o app.
5. **Deploy.** Clique em Deploy. A cada `git push` na branch principal, a Vercel publica de novo sozinha.

## Instalar no celular

- **iPhone:**
  1. Abra o endereço da Vercel no **Safari**.
  2. Entre na sua conta.
  3. Toque em **Compartilhar** (o quadrado com a seta) e depois em **Adicionar à Tela de Início**.
- **Android:** abra no Chrome e toque em **Instalar app**. A aba **Eu** também tem um botão quando o navegador oferece.

## E a App Store?

- **App Store:** publicar exige o **Apple Developer Program, US$ 99 por ano**, sem opção gratuita para pessoas físicas. A isenção vale só para instituições, ONGs e governo.
- **Google Play:** a taxa é **US$ 25, paga uma vez**.

O app já está organizado para isso. Se um dia valer a pena, o mesmo código pode ser embrulhado com Capacitor e enviado às lojas sem reescrever as telas. A Apple pede que o app ofereça mais que um site embrulhado. O Life Quest já tem tela própria, funciona instalado e mostra uma página própria quando fica sem internet. Notificações e widgets nativos ajudariam na aprovação.

## Verificar depois do deploy

- Abra `/manifest.webmanifest`: deve mostrar `"orientation": "portrait"`.
- No Chrome do computador, DevTools → Application: o service worker `sw.js` deve estar ativo.
- Crie uma conta de teste, faça o onboarding e confira as abas Hoje, Semana, Metas, Mundo e Eu.
