"""Persona walks (Cycle 3) against a running server. Each persona stresses a different edge of the onboarding.
Usage: BASE_URL=http://localhost:3000 python3 e2e/personas.py"""
import os, sys, time, asyncio
from playwright.async_api import async_playwright

BASE = os.environ.get("BASE_URL", "http://localhost:3000")
checks = []

def check(name, ok, detail=""):
    checks.append((name, bool(ok)))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))

async def signup(pg, tag):
    await pg.goto(BASE + "/criar-conta")
    await pg.fill("input[name=email]", f"{tag}+{int(time.time() * 1000)}@exemplo.com")
    await pg.fill("input[name=password]", "uma frase longa de teste")
    await pg.click("button:has-text('Criar conta')"); await pg.wait_for_url("**/jornada")
    await pg.click("text=Combinado"); await pg.wait_for_selector("input[name=name]")

async def hero_and_wheel_by_keyboard(pg):
    await pg.wait_for_selector("text=Crie o seu"); await pg.click("button:has-text('Confirmar herói')")
    await pg.wait_for_url("**/heroi")
    await pg.goto(BASE + "/jornada"); await pg.click("text=Começar a parte 2")
    await pg.wait_for_selector("svg.wheel")
    await pg.focus("svg.wheel")
    for i in range(24):
        await pg.keyboard.press(str((i * 3) % 10))  # a varied, keyboard-only wheel
        await pg.keyboard.press("ArrowRight")
    await pg.wait_for_function("() => document.querySelector('b.small')?.textContent.startsWith('24 de 24')", timeout=10000)
    await pg.click("button:has-text('Continuar')"); await pg.wait_for_selector("text=mais importam")
    await pg.click("button:has-text('Nenhuma se destaca')"); await pg.wait_for_selector("text=Qual frase")
    await pg.click("button.area >> nth=0"); await pg.wait_for_selector("text=Antes das perguntas")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        errors = []

        # Lia, 16: a teen needs a responsible adult's awareness before going on
        pg = await (await b.new_context(viewport={"width": 360, "height": 740})).new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
        await signup(pg, "lia")
        await pg.fill("input[name=name]", "Lia")
        for _ in range(9): await pg.click("button[aria-label='Menos um ano']")
        await pg.wait_for_selector("text=Uma pessoa responsável")
        await pg.evaluate("() => document.querySelector('input[name=guardian]').removeAttribute('required')")  # bypass the browser check: the server must refuse too
        await pg.click("button:has-text('Continuar')"); await pg.wait_for_selector("p.err")
        check("Lia (16): the server refuses without a responsible adult's awareness", "responsável" in await pg.inner_text("p.err"))
        await pg.check("input[name=guardian]"); await pg.click("button:has-text('Continuar')")
        await pg.wait_for_selector("text=Etapa 2 · Visão de vida")
        check("Lia (16): with the confirmation she continues", True)

        # Bruno, explorer with no clarity: keyboard-only wheel, "não sei" to everything, stops early
        pg = await (await b.new_context(viewport={"width": 390, "height": 844})).new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
        await signup(pg, "bruno")
        await pg.fill("input[name=name]", "Bruno"); await pg.click("button:has-text('Continuar')")
        await pg.wait_for_selector(".guide:has-text('Quem você quer ser')")
        empty = await pg.input_value("textarea >> nth=0")
        check("Bruno: on first access the vision starts blank instead of invented", empty.strip() == "", repr(empty[:40]))
        check("Bruno: the vision cannot move on with an empty area", await pg.locator("button:has-text('Continuar')").is_disabled())
        for k, v in enumerate(["durmo oito horas por noite", "ligo para a minha mãe todo domingo", "toco violão duas vezes por semana", "saio do trabalho no horário"]): await pg.fill(f"textarea >> nth={k}", v)
        await pg.click("button:has-text('Continuar')")
        await pg.fill("textarea", "Acordo com calma às 7h. Sei o que quero testar este ano."); await pg.click("button:has-text('Continuar')")
        await pg.fill("input[aria-label='Valor 1']", "Calma"); await pg.fill("input[aria-label='Valor 2']", "Saúde"); await pg.fill("input[aria-label='Valor 3']", "Família")
        await pg.click("button:has-text('Continuar')")
        await pg.fill("textarea", "Em 5 anos, eu vivo com calma, saúde e tempo para a minha família."); await pg.click("button:has-text('Continuar')")
        check("Bruno: the vision cannot be approved before both self-ratings", await pg.locator("button:has-text('Aprovar minha visão')").is_disabled())
        await pg.click("[aria-label='Reconhecimento de 1 a 7'] button >> nth=5"); await pg.click("[aria-label='Plausibilidade de 1 a 7'] button >> nth=5")
        await pg.click("button:has-text('Aprovar minha visão')")
        await hero_and_wheel_by_keyboard(pg)
        check("Bruno: the whole wheel can be filled with the keyboard only", True)
        await pg.wait_for_selector("text=Antes das perguntas")
        await pg.click("button:has-text('Pular')"); await pg.wait_for_selector("p.question")
        check("Bruno: the clarity question can be skipped", True)
        q = []
        for _ in range(3):
            q.append(await pg.inner_text("p.question"))
            await pg.fill("textarea", "não sei"); await pg.click("button:has-text('Responder')")
            await pg.wait_for_function("() => !document.querySelector('button.btn')?.textContent.includes('Pensando')", timeout=60000)
        check("Bruno: 'não sei' gets a smaller follow-up, never the same question twice in a row", "Tudo bem não saber" in q[1] and q[0] != q[1], q[1][:60])
        await pg.click("button:has-text('Parar por aqui')")
        await pg.wait_for_selector("text=começa agora")
        check("Bruno: can stop after 3 answers and keep what was said", True)
        await pg.click("text=Montar meu plano"); await pg.wait_for_selector("text=o que")

        # Carla, overloaded: no free time is stopped at the routine with a clear way out
        # (covered by domain tests; here we confirm the message reaches the screen)
        if await pg.locator("button.pick[data-st='foco']").count() == 0: await pg.click("button.pick >> nth=5")
        await pg.click(".mode button:has-text('Guarda')")
        await pg.click("button.pick:not([data-st='foco']) >> nth=0")
        await pg.click("button:has-text('Continuar')"); await pg.wait_for_selector("text=Sua rotina")
        await pg.fill("label:has-text('Trabalho') input", "10"); await pg.fill("label:has-text('Deslocamento') input", "2"); await pg.fill("label:has-text('Cuidados') input", "4")
        await pg.click("button:has-text('Continuar')"); await pg.wait_for_selector("p.err")
        check("Carla: a routine with no free time is stopped with a way out", "abrir espaço" in await pg.inner_text("p.err"))

        check("no uncaught page errors in any persona", not errors, "; ".join(errors[:3]))
        await b.close()
    failed = [c for c in checks if not c[1]]
    print(f"\n{len(checks) - len(failed)}/{len(checks)} persona checks passed")
    sys.exit(1 if failed else 0)

asyncio.run(main())
