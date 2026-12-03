import { db } from "@/db/client";
import { checkinDays, ensureScheduled } from "@/db/plan-repo";
import { microLabel } from "@/domain/plan";
import { microByKey, AXES } from "@/domain/taxonomy";
import { loopUser } from "../guard";
import { CheckinForm, type CheckItem } from "./form";

export const metadata = { title: "Check-in · Life Quest" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const { u, s } = await loopUser();
  await ensureScheduled(db(), u.userId);
  const c = await checkinDays(db(), u.userId, s.timezone);
  const time = (d: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: s.timezone, hour: "2-digit", minute: "2-digit" }).format(d);
  const map = (i: (typeof c.today)[number], day: "hoje" | "ontem"): CheckItem => {
    const m = microByKey(i.microKey);
    return { id: i.id, day, status: i.status, time: time(i.start), title: i.title, area: microLabel(i.microKey), color: m ? AXES[m.axis].color : "#63e6ff", minimumVersion: i.minimumVersion, doneVersion: i.doneVersion, skipReason: i.skipReason, future: i.start > new Date() };
  };
  const items = [...c.yesterdayItems.filter((i) => i.status === "scheduled").map((i) => map(i, "ontem")), ...c.today.map((i) => map(i, "hoje"))];
  return (
    <main className="shell app">
      <h1 className="sr-only">Check-in do dia</h1>
      <CheckinForm items={items} value={s.vision?.values[0] ?? null} initialReflection={c.reflection} />
    </main>
  );
}
