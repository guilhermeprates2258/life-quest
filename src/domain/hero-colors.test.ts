import { describe, expect, it } from "vitest";
import { drawBeard, mixHex, PREVIEW_DEFAULT, recolorMap, slots } from "./hero-colors";

describe("hero preview colours (mirror of the game's recolouring)", () => {
  it("rebuilds the colours the preview PNGs were rendered with", () => {
    expect(slots("m", PREVIEW_DEFAULT).slice(0, 7)).toEqual(["#7d311a", "#50211c", "#a46749", "#e6b993", "#c38664", "#56978f", "#326768"]);
    expect(slots("f", PREVIEW_DEFAULT)).toEqual(expect.arrayContaining(["#7d311a", "#4d0f0a", "#a46749", "#e6b993", "#bf815f", "#377072", "#24384a"]));
  });
  it("changes nothing for the default choice and recolours every slot otherwise", () => {
    expect(recolorMap("m", PREVIEW_DEFAULT).size).toBe(0);
    const m = recolorMap("f", { skin: 4, hairColor: 6, eyes: 0, sig: "#c4553f" });
    expect(m.get(0x7d311a)).toBe(0x3f5f8f);
    expect(m.get(0xe6b993)).toBe(0x744a31);
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080");
  });
  it("draws the beard on the lowest face rows, in hair colours", () => {
    const S = 0xe6b993, H = 0x7d311a, D = 0x50211c;
    const px: number[][] = Array.from({ length: 20 }, () => Array(20).fill(0));
    for (let x = 6; x <= 13; x++) for (let y = 2; y <= 5; y++) px[y]![x] = H; // hair
    for (let x = 7; x <= 12; x++) for (let y = 6; y <= 11; y++) px[y]![x] = S; // face
    const full = px.map((r) => [...r]);
    drawBeard(full, "full");
    expect(full[11]!.filter((v) => v === D).length).toBeGreaterThanOrEqual(4);
    const goatee = px.map((r) => [...r]);
    drawBeard(goatee, "goatee");
    expect(goatee[11]!.filter((v) => v === D).length).toBeLessThan(full[11]!.filter((v) => v === D).length);
    const none = px.map((r) => [...r]);
    drawBeard(none, null);
    expect(none).toEqual(px);
  });
});
