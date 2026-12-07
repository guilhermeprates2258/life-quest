/* The daily notification, written in the hero's voice (it breaks the fourth wall and talks to the person, the way
   Duolingo's owl does): sometimes dry and a little sarcastic, sometimes advice, sometimes plain encouragement. Pure
   rules: who gets what is decided here and tested; sending lives in src/server/push.ts.

   Rules (methodology: messages name the fact, never judge the person):
   - at most one notification a day (the database refuses a second one);
   - the longer someone is away, the rarer the messages (every day up to 3 days, then every 3 days, then weekly
     after two weeks): absence is respected, not punished;
   - never guilt about missing days, never about the person; the sarcasm is aimed at the hero's own situation;
   - while the plan's safety route is open (paused), nothing is sent. */

export type NotifyInput = {
  /** whole days since the app was last opened (0 = opened today or yesterday evening) */
  daysAway: number;
  heroName: string;
  /** activities planned for today and the first one's time and title */
  todayCount: number;
  firstToday: { time: string; title: string } | null;
  /** activities done yesterday out of those planned */
  yesterday: { done: number; planned: number };
  /** finds waiting in the hero's bag that the person has not seen yet */
  newFinds: { chests: number; keys: number };
  /** the person's weekly review is due today */
  reviewDue: boolean;
  /** a number that changes every day (so the same situation does not always get the same line) */
  seed: number;
};

export type Notification = { kind: Kind; title: string; body: string; url: string };
export type Kind = "achado" | "dia" | "ontem_bom" | "ontem_vazio" | "revisao" | "saudade" | "parou" | "sarcasmo" | "ultimo";

/** Whether to send anything today, given the days away (the cadence slows down instead of nagging). */
export function shouldSend(daysAway: number): boolean {
  if (daysAway <= 3) return true;
  if (daysAway <= 14) return daysAway % 3 === 0;
  return daysAway % 7 === 0 && daysAway <= 35;
}

const pick = <T,>(xs: readonly T[], seed: number): T => xs[Math.abs(seed) % xs.length]!;

export function compose(i: NotifyInput): Notification | null {
  if (!shouldSend(i.daysAway)) return null;
  const h = i.heroName || "Seu herói";
  const s = i.seed;

  /* away for a while: the hero speaks about its own state; the 2-day mark is when it stops searching */
  if (i.daysAway >= 30) {
    return { kind: "ultimo", title: `${h} aqui`, body: "Esses lembretes não parecem estar funcionando, então vou dar um tempo neles. O portão continua aqui quando você quiser voltar.", url: "/hoje" };
  }
  if (i.daysAway >= 7) {
    return {
      kind: "sarcasmo",
      title: `${h} aqui`,
      body: pick([
        "Uma semana sem você. Comecei a conversar com os zumbis. Eles não são bons ouvintes.",
        "Reorganizei o inventário 14 vezes. Por ordem alfabética, por cor, por medo. Volta?",
        "Não é cobrança. É só que a horda ficou sabendo que você sumiu.",
      ], s),
      url: "/hoje",
    };
  }
  if (i.daysAway >= 2) {
    return {
      kind: "parou",
      title: `${h} parou de procurar`,
      body: pick([
        "Sem você por aqui, parei de procurar baús. Não tem graça abrir sozinho. Um passo de 2 minutos já me põe de pé.",
        "Guardei a lanterna. Só volto a explorar quando você abrir o app. Sem pressão. Muita pressão.",
        "Dois dias. Não estou contando. (Estou contando.) A versão mínima de hoje resolve.",
      ], s),
      url: "/hoje",
    };
  }

  /* present: news first, then the day */
  if (i.newFinds.chests || i.newFinds.keys) {
    const what = i.newFinds.chests && i.newFinds.keys ? "um baú e uma chave" : i.newFinds.chests ? (i.newFinds.chests > 1 ? `${i.newFinds.chests} baús` : "um baú") : i.newFinds.keys > 1 ? `${i.newFinds.keys} chaves` : "uma chave";
    return {
      kind: "achado",
      title: `${h} achou ${what}`,
      body: i.newFinds.chests && !i.newFinds.keys ? "Está trancado. Se você tiver uma chave, a gente abre junto. Está no inventário." : "Guardei no inventário. Vem ver o que tem dentro.",
      url: "/mundo",
    };
  }
  if (i.reviewDue) {
    return { kind: "revisao", title: "Dia de revisão", body: pick(["Dois minutos para olhar a semana. Eu seguro o portão enquanto isso.", "Antes da próxima horda: o que travou na semana? São 3 perguntas."], s), url: "/semana/revisao" };
  }
  if (i.yesterday.planned > 0 && i.yesterday.done === 0) {
    return {
      kind: "ontem_vazio",
      title: `${h} aqui`,
      body: pick([
        "Ontem não rolou. Acontece até com heróis. Hoje começa pela versão de 2 minutos.",
        "Ontem a horda chegou perto. Hoje um passo pequeno já fecha o portão.",
        "Não vou fingir que não vi ontem. Mas hoje é outro dia e eu sou otimista por contrato.",
      ], s),
      url: "/hoje",
    };
  }
  if (i.yesterday.planned > 0 && i.yesterday.done >= i.yesterday.planned) {
    return {
      kind: "ontem_bom",
      title: "Ontem foi completo",
      body: pick([
        `${i.yesterday.done} de ${i.yesterday.planned}. Os zumbis estão reconsiderando as escolhas deles.`,
        "Dia completo ontem. Não vou dizer que fiquei emocionado. Fiquei um pouco.",
        "Ontem você fez tudo. Hoje, repete o primeiro passo e o resto vem.",
      ], s),
      url: "/hoje",
    };
  }
  if (i.todayCount > 0 && i.firstToday) {
    return {
      kind: "dia",
      title: pick(["Bom dia, aventureiro", `${h} já acordou`, "O dia começou"], s),
      body: pick([
        `Hoje tem ${i.todayCount} ${i.todayCount === 1 ? "passo" : "passos"}. O primeiro: ${i.firstToday.title}, às ${i.firstToday.time}.`,
        `Conselho de herói: comece pelo mais fácil. ${i.firstToday.title}, às ${i.firstToday.time}.`,
        `${i.firstToday.title} às ${i.firstToday.time}. Se o dia apertar, a versão de 2 minutos conta.`,
      ], s),
      url: "/hoje",
    };
  }
  return null;
}
