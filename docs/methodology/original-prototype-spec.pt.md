# Original prototype specification (reference)

> Kept as the source of the deterministic rules (capacity, XP, levels, worlds, stagnation) and of the Balance Wheel taxonomy. Where it conflicts with `behavioral-methodology.pt.md` (Nov 20), the methodology wins.

# Prompt de replicação — Life Quest

> Cole o conteúdo abaixo, da linha "INÍCIO DO PROMPT" até "FIM DO PROMPT", em outra IA com capacidade de escrever arquivos e executar código. A especificação é determinística: números, chaves, fórmulas e textos estão fixados para que o resultado seja equivalente, não apenas parecido.

---

## INÍCIO DO PROMPT

Você é arquiteto de software, product designer e desenvolvedor full-stack. Construa o protótipo de uma aplicação web chamada **Life Quest**, seguindo esta especificação ao pé da letra. Onde houver número, chave ou fórmula, use exatamente o que está escrito. Onde houver texto de interface, use exatamente o texto dado ou uma variação com o mesmo tom.

### 0. Natureza do produto

Aplicação de desenvolvimento pessoal para quem está perdido ou estagnado. A IA conduz a pessoa da pergunta "não sei para onde vou" até "sei o que fazer hoje", e a gamificação torna esse progresso visível.

Cadeia causal obrigatória, nunca invertida:

```
Vida real → Roda de Equilíbrio → Life Vision → Objetivos (1/3/5/10 anos)
→ Atividades → XP → Nível → Personagem → Mundos
```

**Princípio estrutural:** o LLM propõe, o código decide. Capacidade horária, XP, nível, desbloqueio de mundo, badges e verificação de sobreposição são funções puras e testáveis. Nenhum desses valores pode vir da saída do modelo.

### 1. Proibições absolutas

| Não faça | Motivo |
|---|---|
| Transformar em habit tracker ou to-do list | O produto é sobre direção, não sobre marcar caixinhas |
| Substituir o mundo pixel art por gráficos ou dashboards | O mundo é a representação da vida, não um relatório |
| Fazer a IA propor a Life Vision, objetivos ou conselhos por conta própria | A IA pergunta; a decisão é da pessoa |
| Dar XP a atividade sem vínculo com objetivo | Abre farming e desconecta jogo e vida |
| Gerar cronograma que não cabe na rotina real | É o erro clássico dos apps de produtividade |
| Punir ausência com perda de progresso | Estagnação é espelho, não castigo |
| Tratar os quatro eixos como igualmente importantes | O equilíbrio é coerência com a vida daquela pessoa |
| Fazer entrevista longa e genérica | A Roda substitui a entrevista; restam sete perguntas |

### 2. Taxonomia — quatro eixos, onze dimensões, 24 micros

Baseada na Roda de Equilíbrio. A ordem abaixo é horária a partir do topo e deve ser preservada no desenho da roda.

```js
const EIXOS = {
  SAUDE:        { label: "Saúde",                 sub: "Corpo, mente e espírito",            cor: "#7FA98C" },
  RELACOES:     { label: "Relações",              sub: "Laços, afetos e pertencimento",      cor: "#C0705E" },
  PESSOAL:      { label: "Desenv. Pessoal",       sub: "Descobertas, prazeres e plenitude",  cor: "#8E86C4" },
  PROFISSIONAL: { label: "Desenv. Profissional",  sub: "Sustento, evoluções e conquistas",   cor: "#C9A455" },
};

const DIMENSOES = [
  { k:"espiritualidade", eixo:"SAUDE",        label:"Espiritualidade", micros:["Individual","Comunitária"] },
  { k:"esfera_intima",   eixo:"RELACOES",     label:"Esfera íntima",   micros:["Familiar","Conjugal / amorosa","Amizades"] },
  { k:"esfera_coletiva", eixo:"RELACOES",     label:"Esfera coletiva", micros:["Vida social (conexão)","Comunidade (pertencimento)","Sociedade (contribuição)"] },
  { k:"plenitude",       eixo:"PESSOAL",      label:"Plenitude",       micros:["Bem-estar e autoestima","Propósito, sentido e coerência"] },
  { k:"prazer",          eixo:"PESSOAL",      label:"Prazer",          micros:["Diversão","Hobbies"] },
  { k:"expansao",        eixo:"PESSOAL",      label:"Expansão",        micros:["Novos interesses","Novas experiências"] },
  { k:"financas",        eixo:"PROFISSIONAL", label:"Finanças",        micros:["Fluxo mensal","Reservas e patrimônio"] },
  { k:"capacitacao",     eixo:"PROFISSIONAL", label:"Capacitação",     micros:["Técnica","Comportamental"] },
  { k:"desempenho",      eixo:"PROFISSIONAL", label:"Desempenho",      micros:["Energia e motivação","Entregas"] },
  { k:"saude_mental",    eixo:"SAUDE",        label:"Saúde mental",    micros:["Repouso","Pausa e reflexão"] },
  { k:"saude_fisica",    eixo:"SAUDE",        label:"Saúde física",    micros:["Exercícios","Nutrição"] },
];
```

Chave do micro: `` `${dimensao}:${slug(label)}` ``, com `slug` removendo acentos e trocando não-alfanuméricos por `_`. Resultado: 24 micros, seis por eixo. O usuário pode criar filhas v2 de qualquer micro (`dimensao:micro:filha`) quando precisar de mais granularidade — nesse caso o rótulo dele é o oficial e o vínculo com o catálogo fica apenas no metadado.

### 3. Fluxo do usuário — oito etapas

| # | Etapa | Entrega |
|---|---|---|
| 1 | Personagem | Customização pixel art completa |
| 2 | Roda de Equilíbrio | 24 notas de 0 a 10 |
| 3 | Rotina real | Sono, trabalho, estudo, deslocamento, cuidados, estresse |
| 4 | Sete perguntas guiadas | Sinais com evidência literal |
| 5 | Foco e linha de guarda | Até 3 dimensões de foco, até 3 micros inegociáveis |
| 6 | Life Vision | Narrativa, sete blocos, uma frase por eixo |
| 7 | Objetivos 1/3/5/10 com custo | Cadeia encadeada e preço declarado |
| 8 | Plano da semana | Atividades com janela horária e verificação de guarda |

Depois: loop diário (mundo, atividades, XP), revisão sob demanda.

### 4. Motor de descoberta — sete perguntas, não uma entrevista

Etapas fixas, nesta ordem:

```js
const ETAPAS = [
  { k:"SAUDE",        tipo:"eixo",  titulo:"Eixo Saúde" },
  { k:"RELACOES",     tipo:"eixo",  titulo:"Eixo Relações" },
  { k:"PROFISSIONAL", tipo:"eixo",  titulo:"Eixo Desenvolvimento Profissional" },
  { k:"PESSOAL",      tipo:"eixo",  titulo:"Eixo Desenvolvimento Pessoal" },
  { k:"identidade",   tipo:"visao", titulo:"Quem você quer se tornar" },
  { k:"sucesso",      tipo:"visao", titulo:"O que é sucesso para você" },
  { k:"custo",        tipo:"visao", titulo:"O preço que você não aceita pagar" },
];
```

Regras:

- Cada pergunta de eixo é **ancorada na nota que a pessoa deu**: cite o número e o nome da fatia mais baixa daquele eixo e peça o motivo concreto.
- A pergunta de custo contrasta explicitamente o eixo mais alto com o mais baixo: "o que você já vem sacrificando para sustentar o que está alto?"
- Aprofundamento: no máximo **uma** pergunta extra por etapa, quando a resposta sai vaga (`precisaAprofundar`).
- Teto absoluto: 11 turnos.
- "Não sei" é resposta válida — a IA pergunta algo menor e concreto, nunca repete.
- Interface mostra "pergunta X de 7" e uma barra por etapa.

**Regra de evidência (anti-alucinação):** todo sinal extraído precisa do campo `evidencia`, que é trecho literal da fala da pessoa, com no máximo 15 palavras. O código descarta qualquer sinal sem citação literal antes de gravar no estado.

Vision Clarity Score, calculado em código:

| Componente | Peso |
|---|---|
| identidade | 0,20 |
| valores | 0,15 |
| construir | 0,15 |
| evitar | 0,10 |
| sucesso | 0,15 |
| prioridades | 0,15 |
| sacrificios | 0,10 |

```
VCS = Σ(componente × peso) × (1 − 0,05 × contradições_abertas)
```

### 5. Mecânica central — custo por eixo e linha de guarda

Esta é a diferença do produto. Nenhum objetivo existe sem preço.

**Custo por eixo.** Todo objetivo de 1 ano nasce com dois campos obrigatórios gerados pela IA:

- `eixosPressionados`: quais dos quatro eixos tendem a ser sacrificados se a pessoa perseguir o objetivo pelo caminho mais óbvio.
- `aviso`: frase concreta nomeando o que ela perderia.

Raciocínio esperado: terminar a faculdade rápido pressiona SAÚDE (sono, exercício) e RELAÇÕES (noites com quem convive). O plano **não é gerado** enquanto a pessoa não responder "aceito esse preço" ou "quero outra rota" para cada objetivo.

**Linha de guarda.** A pessoa marca até três micros dos quais não abre mão. O prompt do Planner é obrigado a incluir uma atividade de proteção para cada um, mesmo curta (15 a 20 min). Depois da geração, o código verifica:

```js
function checarGuardas(activities, guardas) {
  return guardas.map(gk => ({ micro: gk, protegido: activities.some(a => a.micro === gk) }));
}
```

Guarda sem atividade aparece com ✕ nas telas de plano e perfil, e o Reviewer aponta.

### 6. Motores determinísticos — implemente exatamente

```js
// Capacidade diária
sonoH         = ((toMin(sonoFim) − toMin(sonoInicio) + 1440) % 1440) / 60
comprometidas = sonoH + trabalhoHoras + estudoHoras + deslocamentoHoras + cuidadosHoras
discricionarias = max(0, 24 − comprometidas)
fator = { baixo: 1, medio: 0.8, alto: 0.6 }[estresse]
tetoMin = round(discricionarias × 0.5 × fator × 60)   // metade do tempo livre fica de reserva

// Prioridade do micro (vem da lacuna da Roda, não de opinião)
prioridade = clamp((10 − nota) × 8 + (linhaDeGuarda ? 20 : 0), 0, 100)

// XP
xpBase = { leve: 10, moderada: 25, exigente: 50 };  xpMarco = 150
multAlinhamento  = 0.8 + (prioridade / 100) × 0.7          // 0,8 a 1,5
multConsistencia = 1 + min(streak, 10) × 0.02              // 1,0 a 1,2
decai = feitasHoje >= 3 ? 0.5 : 1                          // da 4ª conclusão do dia em diante
xpFinal = round(xpBase × multAlinhamento × multConsistencia × decai)
tetoDiario = 180                                           // XP por dia

// Níveis
xpDoNivel(n) = round(80 × n^1.6)                           // acumulativo

// Estagnação (dias sem ação)
0–2 active | 3–4 slowing | 5–13 stagnant | 14+ dormant
saturação visual: 1 | 0.75 | 0.45 | 0.2
// Nada é perdido em nenhum estado. Sem decaimento de XP, nível, itens ou mundo.
```

**Janelas livres e anti-sobreposição.** Calcule os blocos ocupados (sono desdobrado quando atravessa a meia-noite, trabalho, estudo), derive as janelas livres de no mínimo 15 minutos, e encaixe cada atividade na primeira janela compatível com a preferência de período (manhã 300–720, tarde 720–1080, noite 1080–1440, qualquer 0–1440), testando colisão contra o que já foi alocado naquele dia, em passos de 15 minutos. Atividade que não cabe **não é comprimida**: vai para a lista `ficouDeFora` com o motivo, e a interface devolve a decisão à pessoa.

No banco de dados do produto real, a mesma garantia é estrutural:

```sql
ALTER TABLE activity_instances ADD CONSTRAINT no_overlap
  EXCLUDE USING gist (user_id WITH =, janela WITH &&)
  WHERE (status IN ('scheduled','done'));
```

**Mundos.** Cinco mundos, oito nós cada. Desbloqueio por **duplo gatilho**: nível mínimo **e** marcos reais mínimos. Só XP não abre nada.

| # | Nome | Tema | Nível mín. | Marcos mín. | XP por nó |
|---|---|---|---|---|---|
| 1 | Vale do Despertar | A névoa recua conforme você anda | 1 | 0 | 120 |
| 2 | Enseada Fria | Águas abertas e passagens de pedra | 4 | 1 | 200 |
| 3 | Planalto Seco | Terra dura, horizonte longo | 7 | 3 | 320 |
| 4 | Bosque Violeta | Luz estranha entre as árvores | 10 | 5 | 450 |
| 5 | Bordas do Mundo | Onde a trilha encontra o limiar | 14 | 8 | 600 |

**Badges (10):** Retrato Honesto (roda preenchida), Primeiro Passo, Linha de Guarda, Preço Encarado, Horizonte Ligado, Sete Dias, Roda Girando (ação nos quatro eixos), Marco Real, Retomada, Ano Um. Raridades: comum, incomum, rara, lendária.

### 7. Prompts dos agentes de IA

Cinco agentes, todos com saída **somente JSON**, validada antes de entrar no estado. Modelo sugerido: `claude-sonnet-4-6`, `max_tokens: 1000`.

**A. Discovery (por etapa).** Conduta: uma pergunta, máximo duas frases, sem elogio, sem preâmbulo, sem conselho; usa as palavras da pessoa e os números da roda; protocolo fato → causa → consequência. Proibido propor visão, objetivo, atividade ou solução.

```json
{"pergunta":"...","precisaAprofundar":false,
 "sinais":[{"evidencia":"trecho literal","micro":"chave","intensidade":3,"valencia":"neg|pos|neutro"}],
 "componentes":[{"componente":"identidade|valores|construir|evitar|sucesso|prioridades|sacrificios","score":40}],
 "contradicao":{"lado_a":"","lado_b":"","pergunta":""},
 "rotina":{}}
```

**B. Vision Builder.** Segunda pessoa, devolutiva e não conselho, máximo duas frases por bloco, "ainda não está claro" quando faltar material. Nunca inventa.

```json
{"narrativa":"até 4 frases","blocos":{"identidade":"...","valores":"...","construir":"...","evitar":"...","sucesso":"...","prioridades":"...","sacrificios":"..."},"porEixo":{"SAUDE":"...","RELACOES":"...","PESSOAL":"...","PROFISSIONAL":"..."}}
```

**C. Objetivos.** Cadeia 10 → 5 → 3 → 1 por dimensão de foco, com custo obrigatório.

```json
{"cadeias":[{"dim":"chave","dez":"...","cinco":"...","tres":"...","um":"...","definicaoPronto":"...","marcos":["..."],"eixosPressionados":["SAUDE"],"aviso":"..."}]}
```

**D. Planner.** Recebe a capacidade calculada como não negociável e a linha de guarda como obrigação. 2 a 4 atividades por dia útil, 15 a 90 minutos cada.

```json
{"atividades":[{"goalId":"id","micro":"chave","titulo":"...","dur":30,"dificuldade":"leve|moderada|exigente","dias":[1,2,3,4,5],"preferencia":"manha|tarde|noite|qualquer","protege":false}],"ficouDeFora":["..."],"observacao":"..."}
```

**E. Reviewer.** Uma observação e uma pergunta de decisão. Sem elogio genérico, sem cobrança. Aponta eixo sem nenhuma ação e guarda desrespeitada.

```json
{"observacao":"até 2 frases","pergunta":"uma pergunta de decisão","sugestao":"reduzir|manter|repriorizar"}
```

### 8. Pixel art — desenhe em canvas, sem assets externos

Tudo com `fillRect` em grade de 1px, `imageSmoothingEnabled = false`, ampliado via CSS `image-rendering: pixelated`.

**Personagem.** Grade 16 × 20, estilo chibi (cabeça grande, corpo curto). Ordem de desenho: sombra → aura (nível 15) → pernas → capa (nível 3) → contorno escuro `#1A1622` → tronco e braços → cabeça → olhos e boca → barba → cabelo → cajado e lanterna (níveis 6 e 10).

Coordenadas essenciais: cabeça `x4–11, y3–9` com orelhas em `x3` e `x12`; olhos 1×2 em `x6` e `x9`, `y6`; tronco `x5–10, y11–15`; braços em `x4` e `x11`; pernas em `x5` e `x9`, `y16–18`.

| Customização | Quantidade |
|---|---|
| Tons de pele | 6 (com variante de sombra para cada) |
| Estilos de cabelo | 10: curto, espetado, ondulado, longo, coque, moicano, chanel, raspado, trancas, calvo |
| Cores de cabelo | 10 |
| Cores de olhos | 6 |
| Barbas | 6: nenhuma, cavanhaque, bigode, cheia, lateral, curta |
| Roupas | 8 |
| Calças | 5 |

A barba acompanha a linha do maxilar e nunca invade o pescoço. Equipamento por nível: capa verde no 3 (com fecho dourado), cajado no 6, lanterna acesa e capa azul no 10, aura e capa roxa no 15. Quadros: idle com oscilação de 1px, caminhada alternando pernas, pose sentada para estagnação.

**Mundo.** Tile de 16px, mapa de 22 × 14 (352 × 224 px), vista de cima.

```js
const TRILHA = [[2,4],[3,4],[4,4],[5,4],[6,4],[6,5],[6,6],[7,6],[8,6],[9,6],[10,6],[10,7],[10,8],
                [11,8],[12,8],[13,8],[14,8],[15,8],[16,8],[17,8],[17,7],[17,6],[18,6],[19,6]];
const NOS = [0,3,6,9,12,15,19,23].map(i => TRILHA[i]);   // 8 marcos sobre a trilha
const AGUA = { x:12, y:2, w:5, h:3 };                     // lago com faixa de areia contínua
const CABANA = { x:3, y:7 };                              // 2x2 tiles
```

Elementos: grama com textura determinística (`(tx*31 + ty*17) % 7`), árvores de borda e clusters, pedras, flores, água com ondulação animada por `tick`, cabana com telhado, janelas e porta. Cinco paletas, uma por mundo.

**Névoa:** rampa suave a partir de três tiles após o último nó alcançado, `alpha = min(0.78, t^0.75 × 0.82)` em faixas de 2px. Nunca uma parede reta.

**Movimento:** setas e WASD, mais dpad em tela pequena. Colisão com árvores, pedras, água (com margem de um tile) e cabana. Velocidade 1,4 px por quadro.

**Estagnação visual:** filtro CSS `saturate(sat) brightness(0.65 + sat × 0.35)` com transição de 1,4s, e o personagem senta quando parado em `stagnant` ou `dormant`.

### 9. Identidade visual

| Elemento | Valor |
|---|---|
| Fundo | `#0E1424` |
| Painel | `#161E33` · painel2 `#1C2440` · linha `#2B3557` |
| Texto | `#E9E3D4` · suave `#8A93AE` |
| Acentos | brass `#C9A455` · sage `#7FA98C` · clay `#C0705E` · violeta `#8E86C4` |
| Serifada | Newsreader — perguntas, títulos, números grandes |
| Sem serifa | IBM Plex Sans — corpo |
| Monoespaçada | IBM Plex Mono — rótulos, evidências citadas, números |

Rótulos de seção em monoespaçada, 11px, caixa alta, `letter-spacing: .14em`. As perguntas da entrevista aparecem em serifada grande, sem balão de chat — a pergunta é o elemento da tela, não uma mensagem.

### 10. Roda de Equilíbrio interativa

SVG, centro em 170, raio interno 22, externo 150, dez anéis, 24 fatias de 15°. Começa no topo (`−π/2`) e cresce em sentido horário. Clique converte raio em nota:

```js
nivel = clamp(ceil((r − 22) / ((150 − 22) / 10)), 1, 10)
fatia = floor(((atan2(dy, dx) + π/2 + 2π) % 2π) / (2π / 24))
```

Clicar na mesma nota zera a fatia. Cor da fatia é a do eixo, com opacidade 0,72. Separadores mais fortes entre dimensões. Rótulos dos quatro eixos ao redor. Versão compacta sem rótulos para o cabeçalho.

### 11. Tecnologia

**Protótipo:** React em arquivo único, canvas para a arte, chamada direta à API do modelo, estado em memória com persistência opcional.

**Produto real:**

| Camada | Escolha | Justificativa |
|---|---|---|
| Framework | Next.js + TypeScript | UI e servidor no mesmo código |
| Banco | PostgreSQL | Necessário pelo `EXCLUDE USING gist` com `tstzrange` |
| ORM | Drizzle | Permite escrever a restrição de exclusão na migração |
| Validação | Zod | Contrato único entre LLM, banco e interface |
| Arte | Canvas 2D | Sem motor de jogo; o mundo é cena viva, não jogo jogável |

Modelo de dados essencial: `users`, `characters`, `discovery_sessions`, `messages`, `signals` (com `evidencia NOT NULL`), `contradictions`, `vision_components`, `life_vision`, `user_micro_areas`, `goals`, `milestones`, `routine_blocks`, `capacity_snapshots`, `activities`, `activity_instances`, `xp_ledger` (livro-razão imutável), `scenarios`, `user_scenario_progress`, `badges`, `user_badges`, `stagnation_events`.

### 12. Entregáveis e ordem de execução

1. Módulo de pixel art isolado e testável (funções puras que recebem um contexto 2D).
2. **Valide a arte antes de seguir:** renderize os sprites e o mapa para PNG com um contexto 2D simulado em Node e inspecione visualmente. Não construa a interface sobre arte não verificada.
3. Motores determinísticos, com teste unitário de capacidade, encaixe sem sobreposição, curva de níveis, desbloqueio de mundo e estagnação.
4. Prompts e camada de IA com validação de esquema.
5. Telas, na ordem do fluxo.
6. Página separada de validação visual: personagem, mundo, roda e componentes de tela, manipuláveis, sem IA e sem fluxo obrigatório.

Inclua um perfil de demonstração que pule a entrevista e caia direto no ciclo diário, e um controle de simulação de tempo (+1, +5, +14 dias) para testar estagnação sem esperar.

### 13. Critérios de aceite

| Verificação | Resultado esperado |
|---|---|
| Entrevista | No máximo 7 perguntas, com contador visível, cada uma citando uma nota da roda |
| Evidência | Nenhum sinal entra no estado sem trecho literal da fala |
| Capacidade | Com 8h de trabalho e 1,5h de cuidados, o teto alocável fica em torno de 144 min por dia |
| Sobreposição | Três atividades noturnas saem em horários sequenciais, sem colisão |
| XP | Teto de 180/dia, queda de 50% da quarta conclusão, nada sem objetivo vinculado |
| Mundo | Com XP alto e poucos marcos reais, o personagem para no fim da trilha e não avança |
| Custo | Nenhum plano é gerado antes de a pessoa aceitar ou recusar o preço de cada objetivo |
| Guarda | Guarda sem atividade de proteção aparece marcada com ✕ |
| Estagnação | Após 5 dias, o personagem senta e a cena dessatura; nada é perdido |

## FIM DO PROMPT
