import { describe, expect, it } from "vitest";
import { inSentence, tidy, tidyList, tidyTyped } from "./text";

describe("tidy", () => {
  it("fixes spacing, capitals and the final period of a sentence", () => {
    expect(tidy("  eu corro 10 km  ,três vezes por semana ")).toBe("Eu corro 10 km, três vezes por semana.");
    expect(tidy("durmo cedo. acordo bem")).toBe("Durmo cedo. Acordo bem.");
  });
  it("keeps numbers, times and addresses intact", () => {
    expect(tidy("correr 1,5 km às 7:30", "titulo")).toBe("Correr 1,5 km às 7:30");
    expect(tidy("guardar R$ 10.000 no ano", "titulo")).toBe("Guardar R$ 10.000 no ano");
    expect(tidy("ler no site.com", "titulo")).toBe("Ler no site.com");
  });
  it("fixes unambiguous accent slips and leaves ambiguous words alone", () => {
    expect(tidy("beber agua de manha e nao esquecer", "titulo")).toBe("Beber água de manhã e não esquecer");
    expect(tidy("ele esta bem e so isso", "titulo")).toBe("Ele esta bem e so isso");
    expect(tidy("Falar INGLES", "titulo")).toBe("Falar INGLÊS");
  });
  it("titles never end with a period; sentences keep ? and !", () => {
    expect(tidy("Ler 10 páginas.", "titulo")).toBe("Ler 10 páginas");
    expect(tidy("isso ainda é você?")).toBe("Isso ainda é você?");
    expect(tidy("vamos!!!!")).toBe("Vamos!");
  });
  it("empty stays empty", () => {
    expect(tidy("   ")).toBe("");
    expect(tidyList([" coragem ", "", "família"])).toEqual(["Coragem", "Família"]);
  });
  it("places a title inside a sentence", () => {
    expect(inSentence("Correr 5 km")).toBe("correr 5 km");
    expect(inSentence("ONG do bairro")).toBe("ONG do bairro");
  });
});

import { anchorPhrase, contract } from "./text";
describe("moments", () => {
  it("contracts prepositions with articles", () => {
    expect(contract("Depois de o almoço")).toBe("Depois do almoço");
    expect(contract("Depois de a reunião em a sala")).toBe("Depois da reunião na sala");
    expect(contract("Antes de um treino")).toBe("Antes de um treino");
  });
  it("turns an old typed anchor into a complete phrase", () => {
    expect(anchorPhrase("o almoço")).toBe("Depois do almoço");
    expect(anchorPhrase("escovar os dentes de manhã")).toBe("Depois de escovar os dentes de manhã");
    expect(anchorPhrase("Ao acordar")).toBe("Ao acordar");
    expect(anchorPhrase("  ")).toBeNull();
  });
});

describe("text typed the wrong way (owner, 2026-12-08, part 10)", () => {
  it("fixes more unambiguous accent slips and leaves ambiguous verb forms alone", () => {
    expect(tidy("levar a crianca no onibus e ver o horario", "titulo")).toBe("Levar a criança no ônibus e ver o horário");
    expect(tidy("musculacao com mais disciplina e paciencia")).toBe("Musculação com mais disciplina e paciência.");
    expect(tidy("ele publica e experiencia", "titulo")).toBe("Ele publica e experiencia");
  });
  it("tidies a field as it is left, keeping the ending the person chose", () => {
    expect(tidyTyped("  correr   no parque ,depois do cafe ")).toBe("Correr no parque, depois do café");
    expect(tidyTyped("foi um dia bom.")).toBe("Foi um dia bom.");
    expect(tidyTyped("vou conseguir ?")).toBe("Vou conseguir?");
    expect(tidyTyped("   ")).toBe("");
  });
});
