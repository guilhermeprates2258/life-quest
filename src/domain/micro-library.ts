/* Micro-goals ready to pick, per area of the wheel of life (owner, 2026-12-08: free text must not carry grammar
   slips; micro-goals must be easy to create). Each one is small enough for a hard day thanks to its 2-minute
   version (Fogg 2019, tiny habits: E3) and is meant to be anchored to an existing routine (implementation
   intentions, Gollwitzer & Sheeran 2006: E1). Texts are written once here, reviewed, and never typed by the person.
   `diaria` = a daily action with no fixed time (habit); `sessao` = a timed session on chosen weekdays. */

export type MicroKind = "diaria" | "sessao";
export interface MicroGoal {
  title: string;
  /** the 2-minute version, for days when the full one does not fit */
  minimum: string;
  kind: MicroKind;
  /** sessions only */
  durationMin?: number;
  difficulty: "leve" | "moderada" | "exigente";
  /** suggested weekdays, bit 0 = Sunday (127 = every day) */
  days: number;
  /** suggested moment, a complete phrase shown as is ("Depois do almoço") */
  anchor: string;
}

const EVERY = 127, WEEKDAYS = 0b0111110, MWF = 0b0101010, TT = 0b0010100, WEEKEND = 0b1000001;

export const MICRO_LIBRARY: Record<string, MicroGoal[]> = {
  "espiritualidade:individual": [
    { title: "Meditar 10 minutos", minimum: "Respirar fundo 5 vezes, em silêncio", kind: "diaria", difficulty: "leve", days: EVERY, anchor: "Ao acordar" },
    { title: "Ler um trecho de um texto que me inspira", minimum: "Ler uma frase", kind: "diaria", difficulty: "leve", days: EVERY, anchor: "Depois do café da manhã" },
    { title: "Escrever três coisas boas do dia", minimum: "Pensar em uma coisa boa do dia", kind: "diaria", difficulty: "leve", days: EVERY, anchor: "Antes de deitar" },
  ],
  "espiritualidade:comunitaria": [
    { title: "Participar de um encontro do meu grupo", minimum: "Mandar uma mensagem para alguém do grupo", kind: "sessao", durationMin: 60, difficulty: "moderada", days: 0b0000001, anchor: "Depois do almoço de domingo" },
    { title: "Ajudar em uma atividade da comunidade", minimum: "Perguntar onde posso ajudar", kind: "sessao", durationMin: 60, difficulty: "moderada", days: 0b1000000, anchor: "Depois do café da manhã de sábado" },
    { title: "Conversar com alguém que compartilha meus valores", minimum: "Mandar uma mensagem de apoio", kind: "sessao", durationMin: 20, difficulty: "leve", days: TT, anchor: "Depois do almoço" },
  ],
  "esfera_intima:familiar": [
    { title: "Jantar com a família sem celular", minimum: "Deixar o celular em outro cômodo por 2 minutos", kind: "sessao", durationMin: 30, difficulty: "leve", days: WEEKDAYS, anchor: "Ao chegar em casa" },
    { title: "Ligar para meus pais", minimum: "Mandar uma mensagem carinhosa", kind: "sessao", durationMin: 15, difficulty: "leve", days: 0b0001000, anchor: "Depois do almoço" },
    { title: "Brincar ou conversar com meus filhos", minimum: "Perguntar como foi o dia deles", kind: "diaria", difficulty: "leve", days: EVERY, anchor: "Ao chegar em casa" },
  ],
  "esfera_intima:conjugal_amorosa": [
    { title: "Conversar a dois sem telas", minimum: "Perguntar como foi o dia e ouvir", kind: "diaria", difficulty: "leve", days: EVERY, anchor: "Depois do jantar" },
    { title: "Programar um encontro a dois", minimum: "Sugerir uma data", kind: "sessao", durationMin: 120, difficulty: "moderada", days: 0b0100000, anchor: "Depois do trabalho de sexta" },
    { title: "Fazer um gesto de cuidado", minimum: "Mandar uma mensagem de carinho", kind: "diaria", difficulty: "leve", days: EVERY, anchor: "Depois do almoço" },
  ],
  "esfera_intima:amizades": [
    { title: "Falar com um amigo próximo", minimum: "Mandar uma mensagem para um amigo", kind: "sessao", durationMin: 20, difficulty: "leve", days: TT, anchor: "Depois do almoço" },
    { title: "Marcar um encontro com amigos", minimum: "Propor uma data no grupo", kind: "sessao", durationMin: 120, difficulty: "moderada", days: WEEKEND, anchor: "Depois do café da manhã de sábado" },
    { title: "Lembrar de uma data importante de um amigo", minimum: "Anotar um aniversário na agenda", kind: "sessao", durationMin: 10, difficulty: "leve", days: 0b0000010, anchor: "Ao abrir a agenda" },
  ],
  "esfera_coletiva:vida_social_conexao": [
    { title: "Sair para encontrar pessoas", minimum: "Aceitar ou fazer um convite", kind: "sessao", durationMin: 120, difficulty: "moderada", days: 0b1000000, anchor: "Depois do almoço de sábado" },
    { title: "Puxar conversa com alguém novo", minimum: "Cumprimentar alguém pelo nome", kind: "diaria", difficulty: "leve", days: WEEKDAYS, anchor: "Ao chegar ao trabalho" },
    { title: "Participar de um evento ou grupo de interesse", minimum: "Procurar um evento perto de casa", kind: "sessao", durationMin: 90, difficulty: "moderada", days: 0b0010000, anchor: "Depois do jantar" },
  ],
  "esfera_coletiva:comunidade_pertencimento": [
    { title: "Ir a um encontro do meu grupo", minimum: "Responder no grupo", kind: "sessao", durationMin: 90, difficulty: "moderada", days: 0b0001000, anchor: "Depois do jantar" },
    { title: "Conhecer um vizinho", minimum: "Cumprimentar um vizinho", kind: "sessao", durationMin: 15, difficulty: "leve", days: WEEKEND, anchor: "Ao sair de casa" },
    { title: "Contribuir com uma tarefa do grupo", minimum: "Oferecer ajuda em uma mensagem", kind: "sessao", durationMin: 30, difficulty: "leve", days: 0b0000100, anchor: "Depois do almoço" },
  ],
  "esfera_coletiva:sociedade_contribuicao": [
    { title: "Fazer trabalho voluntário", minimum: "Pesquisar um projeto social", kind: "sessao", durationMin: 120, difficulty: "moderada", days: 0b1000000, anchor: "Depois do café da manhã de sábado" },
    { title: "Doar algo que não uso", minimum: "Separar um item para doar", kind: "sessao", durationMin: 20, difficulty: "leve", days: 0b0000001, anchor: "Ao arrumar a casa" },
    { title: "Ensinar algo que sei a alguém", minimum: "Responder a uma dúvida de alguém", kind: "sessao", durationMin: 30, difficulty: "moderada", days: 0b0010000, anchor: "Depois do almoço" },
  ],
  "plenitude:bem_estar_e_autoestima": [
    { title: "Fazer algo que me faz bem", minimum: "Ouvir uma música de que gosto", kind: "diaria", difficulty: "leve", days: EVERY, anchor: "Ao voltar do trabalho" },
    { title: "Anotar uma conquista do dia", minimum: "Pensar em uma coisa que fiz bem", kind: "diaria", difficulty: "leve", days: EVERY, anchor: "Antes de deitar" },
    { title: "Cuidar da aparência com calma", minimum: "Tomar um banho sem pressa", kind: "sessao", durationMin: 20, difficulty: "leve", days: MWF, anchor: "Ao acordar" },
  ],
  "plenitude:proposito_sentido_e_coerencia": [
    { title: "Reler minha visão de vida", minimum: "Ler a declaração da visão", kind: "diaria", difficulty: "leve", days: EVERY, anchor: "Depois do café da manhã" },
    { title: "Escrever sobre o que dá sentido ao meu dia", minimum: "Escrever uma frase", kind: "sessao", durationMin: 15, difficulty: "leve", days: 0b0000001, anchor: "Depois do café da manhã de domingo" },
    { title: "Decidir uma ação coerente com meus valores", minimum: "Escolher uma coisa para dizer não", kind: "diaria", difficulty: "moderada", days: WEEKDAYS, anchor: "Ao abrir a agenda" },
  ],
  "prazer:diversao": [
    { title: "Reservar um tempo só para me divertir", minimum: "Assistir a um vídeo engraçado", kind: "sessao", durationMin: 60, difficulty: "leve", days: WEEKEND, anchor: "Depois do almoço de sábado" },
    { title: "Jogar ou brincar sem culpa", minimum: "Jogar uma partida rápida", kind: "sessao", durationMin: 30, difficulty: "leve", days: 0b0010000, anchor: "Depois do jantar" },
    { title: "Sair para um passeio leve", minimum: "Dar uma volta no quarteirão", kind: "sessao", durationMin: 45, difficulty: "leve", days: 0b0000001, anchor: "Depois do almoço de domingo" },
  ],
  "prazer:hobbies": [
    { title: "Praticar meu hobby", minimum: "Separar o material do hobby", kind: "sessao", durationMin: 30, difficulty: "leve", days: TT, anchor: "Depois do jantar" },
    { title: "Tocar um instrumento", minimum: "Tocar uma música", kind: "sessao", durationMin: 20, difficulty: "moderada", days: MWF, anchor: "Ao voltar do trabalho" },
    { title: "Desenhar, escrever ou criar algo", minimum: "Fazer um rascunho de 2 minutos", kind: "sessao", durationMin: 30, difficulty: "leve", days: WEEKEND, anchor: "Depois do café da manhã" },
  ],
  "expansao:novos_interesses": [
    { title: "Estudar um assunto novo", minimum: "Ler um parágrafo sobre o assunto", kind: "sessao", durationMin: 25, difficulty: "moderada", days: TT, anchor: "Depois do jantar" },
    { title: "Assistir a uma aula ou palestra", minimum: "Assistir aos 2 primeiros minutos", kind: "sessao", durationMin: 30, difficulty: "leve", days: 0b0001000, anchor: "Depois do almoço" },
    { title: "Ler 10 páginas de um livro", minimum: "Ler uma página", kind: "diaria", difficulty: "leve", days: EVERY, anchor: "Antes de deitar" },
  ],
  "expansao:novas_experiencias": [
    { title: "Visitar um lugar novo", minimum: "Escolher o lugar e a data", kind: "sessao", durationMin: 120, difficulty: "moderada", days: 0b1000000, anchor: "Depois do café da manhã de sábado" },
    { title: "Provar algo diferente", minimum: "Pedir um prato que nunca comi", kind: "sessao", durationMin: 30, difficulty: "leve", days: 0b0100000, anchor: "No almoço de sexta" },
    { title: "Fazer um caminho diferente", minimum: "Mudar uma rua do trajeto", kind: "diaria", difficulty: "leve", days: WEEKDAYS, anchor: "Ao sair de casa" },
  ],
  "financas:fluxo_mensal": [
    { title: "Anotar os gastos do dia", minimum: "Anotar o maior gasto do dia", kind: "diaria", difficulty: "leve", days: EVERY, anchor: "Depois do jantar" },
    { title: "Revisar o orçamento da semana", minimum: "Olhar o saldo da conta", kind: "sessao", durationMin: 20, difficulty: "moderada", days: 0b0000001, anchor: "Depois do café da manhã de domingo" },
    { title: "Pagar as contas em dia", minimum: "Conferir os vencimentos da semana", kind: "sessao", durationMin: 15, difficulty: "leve", days: 0b0000010, anchor: "Ao abrir o computador" },
  ],
  "financas:reservas_e_patrimonio": [
    { title: "Separar o valor da reserva", minimum: "Transferir qualquer valor para a reserva", kind: "sessao", durationMin: 10, difficulty: "leve", days: 0b0000010, anchor: "Ao receber o salário" },
    { title: "Estudar sobre investimentos", minimum: "Ler um artigo curto", kind: "sessao", durationMin: 20, difficulty: "moderada", days: 0b0010000, anchor: "Depois do jantar" },
    { title: "Evitar uma compra por impulso", minimum: "Esperar um dia antes de comprar", kind: "diaria", difficulty: "moderada", days: EVERY, anchor: "Antes de finalizar uma compra" },
  ],
  "capacitacao:tecnica": [
    { title: "Estudar para a minha área", minimum: "Ler uma página do material", kind: "sessao", durationMin: 30, difficulty: "moderada", days: MWF, anchor: "Depois do almoço" },
    { title: "Praticar um idioma", minimum: "Aprender uma palavra nova", kind: "diaria", difficulty: "leve", days: EVERY, anchor: "Depois do café da manhã" },
    { title: "Fazer um exercício prático do curso", minimum: "Abrir o exercício e ler o enunciado", kind: "sessao", durationMin: 45, difficulty: "exigente", days: TT, anchor: "Depois do jantar" },
  ],
  "capacitacao:comportamental": [
    { title: "Ouvir sem interromper em uma conversa", minimum: "Fazer uma pergunta e esperar a resposta", kind: "diaria", difficulty: "moderada", days: WEEKDAYS, anchor: "Na primeira reunião do dia" },
    { title: "Organizar as prioridades do dia", minimum: "Escolher a tarefa mais importante", kind: "diaria", difficulty: "leve", days: WEEKDAYS, anchor: "Ao chegar ao trabalho" },
    { title: "Pedir uma opinião sincera sobre meu trabalho", minimum: "Perguntar o que posso melhorar", kind: "sessao", durationMin: 15, difficulty: "moderada", days: 0b0100000, anchor: "Na reunião de sexta" },
  ],
  "desempenho:energia_e_motivacao": [
    { title: "Fazer uma pausa a cada 90 minutos", minimum: "Levantar e alongar por 2 minutos", kind: "diaria", difficulty: "leve", days: WEEKDAYS, anchor: "Ao terminar uma tarefa" },
    { title: "Começar o dia pela tarefa mais importante", minimum: "Abrir a tarefa e trabalhar 2 minutos", kind: "diaria", difficulty: "moderada", days: WEEKDAYS, anchor: "Ao chegar ao trabalho" },
    { title: "Encerrar o trabalho no horário", minimum: "Anotar o que fica para amanhã", kind: "diaria", difficulty: "moderada", days: WEEKDAYS, anchor: "No fim do expediente" },
  ],
  "desempenho:entregas": [
    { title: "Planejar as entregas da semana", minimum: "Listar as três entregas principais", kind: "sessao", durationMin: 20, difficulty: "leve", days: 0b0000010, anchor: "Ao chegar ao trabalho" },
    { title: "Trabalhar em bloco, sem distrações", minimum: "Silenciar o celular por 2 minutos", kind: "sessao", durationMin: 50, difficulty: "exigente", days: WEEKDAYS, anchor: "Depois do café da manhã" },
    { title: "Avisar com antecedência se algo vai atrasar", minimum: "Conferir os prazos da semana", kind: "diaria", difficulty: "leve", days: WEEKDAYS, anchor: "Ao abrir o e-mail" },
  ],
  "saude_mental:repouso": [
    { title: "Deitar no horário combinado", minimum: "Desligar a tela 10 minutos antes", kind: "diaria", difficulty: "moderada", days: EVERY, anchor: "Depois do jantar" },
    { title: "Desligar telas uma hora antes de dormir", minimum: "Deixar o celular longe da cama", kind: "diaria", difficulty: "moderada", days: EVERY, anchor: "Depois de escovar os dentes à noite" },
    { title: "Tirar um tempo de descanso de verdade", minimum: "Deitar 2 minutos de olhos fechados", kind: "sessao", durationMin: 30, difficulty: "leve", days: WEEKEND, anchor: "Depois do almoço" },
  ],
  "saude_mental:pausa_e_reflexao": [
    { title: "Fazer uma pausa para respirar", minimum: "Respirar fundo três vezes", kind: "diaria", difficulty: "leve", days: EVERY, anchor: "Depois do almoço" },
    { title: "Escrever como foi o dia", minimum: "Escrever uma palavra sobre o dia", kind: "diaria", difficulty: "leve", days: EVERY, anchor: "Antes de deitar" },
    { title: "Caminhar sem celular", minimum: "Andar 2 minutos ao ar livre", kind: "sessao", durationMin: 20, difficulty: "leve", days: MWF, anchor: "Depois do almoço" },
  ],
  "saude_fisica:exercicios": [
    { title: "Correr ou caminhar", minimum: "Calçar o tênis e sair na porta", kind: "sessao", durationMin: 30, difficulty: "moderada", days: MWF, anchor: "Ao acordar" },
    { title: "Treinar força", minimum: "Fazer 5 agachamentos", kind: "sessao", durationMin: 40, difficulty: "exigente", days: TT, anchor: "Ao voltar do trabalho" },
    { title: "Alongar o corpo", minimum: "Alongar por 2 minutos", kind: "diaria", difficulty: "leve", days: EVERY, anchor: "Ao acordar" },
  ],
  "saude_fisica:nutricao": [
    { title: "Comer uma fruta", minimum: "Deixar uma fruta à vista", kind: "diaria", difficulty: "leve", days: EVERY, anchor: "Depois do almoço" },
    { title: "Preparar a marmita do dia seguinte", minimum: "Separar o pote e os ingredientes", kind: "sessao", durationMin: 30, difficulty: "moderada", days: 0b0011110, anchor: "Depois do jantar" },
    { title: "Fazer as refeições sem pressa", minimum: "Comer a primeira garfada sem tela", kind: "diaria", difficulty: "leve", days: EVERY, anchor: "Ao sentar à mesa" },
  ],
};

/** The suggestions for an area (empty for an unknown key). */
export function suggestionsFor(microKey: string | null | undefined): MicroGoal[] {
  return (microKey && MICRO_LIBRARY[microKey]) || [];
}

/** "toda segunda, quarta e sexta" / "todo dia" / "de segunda a sexta", from a weekday mask (bit 0 = Sunday). */
export function daysLabel(mask: number): string {
  const names = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
  if (mask === 127) return "todo dia";
  if (mask === WEEKDAYS) return "de segunda a sexta";
  if (mask === WEEKEND) return "sábado e domingo";
  const on = names.filter((_, i) => mask & (1 << i));
  if (!on.length) return "nenhum dia";
  return on.length === 1 ? (on[0] === "sábado" || on[0] === "domingo" ? `todo ${on[0]}` : `toda ${on[0]}`) : on.slice(0, -1).join(", ") + " e " + on[on.length - 1];
}
