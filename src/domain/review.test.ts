import { describe, expect, it } from "vitest";
import { canCheckIn, creditedMinutes, diagnose, everyWeekday, goalProgress, stalled, weekMessage, weekStart } from "./review";

describe("weekly diagnosis (3 questions → a hypothesis the person confirms)", () => {
  it("life feeling heavy always points to overload first", () => {
    expect(diagnose({ want: 9, ifEasy: true, obstacle: "vida_pesada" })).toBe(8);
  });
  it("low wish or 'no, even if easy' means not now, or not hers when motives come from outside", () => {
    expect(diagnose({ want: 3, ifEasy: true, obstacle: "deixei_depois" })).toBe(1);
    expect(diagnose({ want: 8, ifEasy: false, obstacle: "esqueci" })).toBe(1);
    expect(diagnose({ want: 3, ifEasy: true, obstacle: "deixei_depois", selfConcordance: -2 })).toBe(2);
    expect(diagnose({ want: 8, ifEasy: true, obstacle: "nao_importante" })).toBe(2);
  });
  it("when she still wants it and would do it if easy, the obstacle names the cause", () => {
    expect(diagnose({ want: 8, ifEasy: true, obstacle: "nao_sei_como" })).toBe(4);
    expect(diagnose({ want: 8, ifEasy: true, obstacle: "nao_consigo" })).toBe(3);
    expect(diagnose({ want: 8, ifEasy: true, obstacle: "tempo_energia" })).toBe(5);
    expect(diagnose({ want: 8, ifEasy: true, obstacle: "deixei_depois" })).toBe(6);
    expect(diagnose({ want: 8, ifEasy: true, obstacle: "esqueci" })).toBe(7);
  });
  it("a goal stalls below 40% of its planned sessions", () => {
    expect(stalled(5, 1)).toBe(true);
    expect(stalled(5, 2)).toBe(false);
    expect(stalled(0, 0)).toBe(false);
  });
});

describe("goal progress", () => {
  it("frames what was done before half, what is left after (Koo & Fishbach)", () => {
    expect(goalProgress(60 * 6, 40).label).toBe("15% concluído");
    expect(goalProgress(60 * 30, 40).label).toBe("Faltam 10 h");
    expect(goalProgress(60 * 50, 40)).toMatchObject({ ratio: 1, label: "Meta de horas cumprida" });
  });
  it("the 2-minute version credits 2 minutes", () => {
    expect(creditedMinutes(30, "minima")).toBe(2);
    expect(creditedMinutes(30, "completa")).toBe(30);
  });
});

describe("the week and the check-in window", () => {
  it("weeks start on Sunday", () => {
    expect(weekStart("2026-12-02")).toBe("2026-11-29"); // a Wednesday
    expect(weekStart("2026-11-29")).toBe("2026-11-29");
  });
  it("today and yesterday can be checked in; nothing older or ahead", () => {
    expect(canCheckIn("2026-12-02", "2026-12-02")).toBe(true);
    expect(canCheckIn("2026-12-01", "2026-12-02")).toBe(true);
    expect(canCheckIn("2026-11-30", "2026-12-02")).toBe(false);
    expect(canCheckIn("2026-12-03", "2026-12-02")).toBe(false);
  });
  it("messages name the fact and never judge", () => {
    expect(weekMessage(10, 3)).toMatch(/atrapalhou/);
    expect(weekMessage(10, 10)).toMatch(/completa/);
    expect(weekMessage(0, 0)).toMatch(/Descanso/);
  });
});

describe("review day wording", () => {
  it("agrees in gender: todo domingo, toda segunda-feira, todo sábado", () => {
    expect(everyWeekday(0)).toBe("todo domingo");
    expect(everyWeekday(1)).toBe("toda segunda-feira");
    expect(everyWeekday(6)).toBe("todo sábado");
  });
});
