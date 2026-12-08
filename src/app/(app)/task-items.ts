/* Turns the tasks read from the database into the rows the screens show (server side). */
import type { TaskView } from "@/db/task-repo";
import type { TaskItem } from "@/components/Tasks";
import { WEEKDAYS, microLabel } from "@/domain/plan";
import { AXES, microByKey } from "@/domain/taxonomy";

const dayName = (d: string) => `${WEEKDAYS[new Date(d + "T12:00:00Z").getUTCDay()]!.toLowerCase()}, ${Number(d.slice(8, 10))}`;

export function taskItems(list: readonly TaskView[]): TaskItem[] {
  return list.map((t) => ({
    id: t.id,
    title: t.title,
    area: microLabel(t.microKey),
    color: AXES[microByKey(t.microKey)?.axis ?? "SAUDE"].color,
    when: t.doneDay && !t.day ? `feita ${dayName(t.doneDay)}` : t.day ? dayName(t.day) : "nesta semana, quando der",
    done: !!t.doneDay,
    xp: t.xp,
  }));
}
