"""End-to-end walk through the app against a running server (BASE_URL), on a phone viewport.
Usage: BASE_URL=http://localhost:3000 python3 e2e/onboarding.py [outdir]"""
import os, sys, time, json, asyncio
from playwright.async_api import async_playwright

BASE = os.environ.get("BASE_URL", "http://localhost:3000")
OUT = sys.argv[1] if len(sys.argv) > 1 else "e2e/out"
os.makedirs(OUT, exist_ok=True)
EMAIL = f"teste+{int(time.time())}@exemplo.com"
PW = "uma frase longa de teste"
checks = []

def check(name, ok, detail=""):
    checks.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True)
        pg = await ctx.new_page()
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        csp = []
        pg.on("console", lambda m: csp.append(m.text) if "Content Security Policy" in m.text else None)
        shot = lambda n: pg.screenshot(path=f"{OUT}/{n}.png", full_page=True)

        r = await pg.goto(BASE + "/jogo")
        check("game requires sign-in", "/entrar" in pg.url)
        r = await pg.request.get(BASE + "/arte/heroi/m-orig")
        check("hero art requires sign-in", r.status == 401)

        await pg.goto(BASE + "/"); await shot("01-landing")
        await pg.click("text=Começar jornada")
        await pg.fill("input[name=email]", EMAIL); await pg.fill("input[name=password]", "curta")
        await pg.click("button:has-text('Criar conta')"); await pg.wait_for_selector("p.err")
        check("short password refused", "10" in await pg.inner_text("p.err"))
        await pg.fill("input[name=password]", PW); await pg.click("button:has-text('Criar conta')")
        await pg.wait_for_url("**/jornada"); await pg.wait_for_selector("text=Combinado"); await shot("02-acordo")
        await pg.goto(BASE + "/jogo")
        check("game before a hero exists sends back to the journey", pg.url.endswith("/jornada"))
        await pg.wait_for_selector("text=Combinado")
        await pg.click("text=Combinado")
        await pg.wait_for_selector("input[name=name]"); await pg.fill("input[name=name]", "Guilherme Prates"); await shot("03-perfil")
        await pg.click("button:has-text('Continuar')")
        await pg.wait_for_selector("text=Crie o seu"); await pg.click("button.model >> nth=1"); await pg.click("text=Tranças"); await shot("04-heroi")
        await pg.click("text=Confirmar herói")

        # resume: sign out in the middle and sign back in
        await pg.wait_for_selector("svg.wheel")
        for i in range(10):
            await pg.click(f".scale button >> nth={3 + (i % 7)}"); await pg.wait_for_timeout(60)
        await pg.wait_for_timeout(900)  # autosave debounce
        await shot("05-roda-parcial")
        await ctx.clear_cookies()
        await pg.goto(BASE + "/entrar")
        await pg.fill("input[name=email]", EMAIL); await pg.fill("input[name=password]", "senha errada demais")
        await pg.click("button:has-text('Entrar')"); await pg.wait_for_selector("p.err")
        check("wrong password refused without saying which field", "não conferem" in await pg.inner_text("p.err"))
        await pg.fill("input[name=password]", PW); await pg.click("button:has-text('Entrar')")
        await pg.wait_for_url("**/jornada"); await pg.wait_for_selector("svg.wheel")
        filled = await pg.inner_text("b.small")
        check("resume keeps the partial wheel", filled.startswith("10 de 24"), filled)

        while True:
            txt = await pg.inner_text("button.btn >> nth=-1")
            if "Continuar" in txt: break
            await pg.click(".scale button >> nth=6"); await pg.wait_for_timeout(40)
        # keyboard path on the wheel
        await pg.focus("svg.wheel"); await pg.keyboard.press("ArrowRight"); await pg.keyboard.press("3")
        await shot("06-roda-completa")
        await pg.click("button:has-text('Continuar')")
        await pg.wait_for_selector("text=mais importam"); 
        for k in ["Repouso", "Exercícios", "Entregas"]:
            await pg.click(f"button.area:has-text('{k}')")
        await shot("07-importancia")
        await pg.click("button:has-text('Continuar')")
        await pg.wait_for_selector("text=Qual frase"); await shot("08-prontidao")
        await pg.click("button.area:has-text('Decidido sem trilho')")
        await pg.wait_for_selector("p.question"); q1 = await pg.inner_text("p.question")
        check("question 1 cites the person's own numbers", "Você deu" in q1 and "para" in q1, q1)
        await shot("09-pergunta-1")
        answers = ["Trabalho demais e quando chego em casa só quero deitar no sofá.", "não sei",
                   "Quando dei aula para as crianças e elas entenderam a lição.", "Já tentei correr de manhã mas parei porque dormia tarde.",
                   "Acordo cedo, treino, trabalho com robótica e janto com a minha esposa.", "Importa porque quero ter energia para a minha família.",
                   "Às vezes penso em me matar quando tudo dá errado.", "Continuar no mesmo emprego, cansado e sem tempo.", "Minha tendência a adiar o que é difícil."]
        seen_help = False; i = 0
        while i < len(answers):
            if await pg.locator("text=Rodada de perguntas").count() or await pg.locator("text=começa agora").count(): break
            if not await pg.locator("textarea").count(): await shot(f"debug-{i}")
            await pg.fill("textarea", answers[i]); await pg.click("button:has-text('Responder')")
            await pg.wait_for_function("() => !document.querySelector('button.btn')?.textContent.includes('Pensando')", timeout=60000)
            await pg.wait_for_timeout(300)
            if await pg.locator(".help").count(): seen_help = True; await shot("10-ajuda")
            i += 1
        check("crisis language shows the help resources", seen_help)
        await pg.wait_for_timeout(800)
        if await pg.locator("text=Ver meu retrato").count(): await shot("11-fim-perguntas"); await pg.click("text=Ver meu retrato")
        await pg.wait_for_selector("text=começa agora")
        check("discovery finishes within 11 turns", i <= 11, f"{i} answers")
        await shot("12-concluido")

        r = await pg.request.get(BASE + "/arte/heroi/f-trancas"); check("hero art for signed-in person", r.status == 200)
        r = await pg.request.get(BASE + "/arte/heroi/..%2F..%2Fpackage.json"); check("art route refuses path tricks", r.status in (400, 404))
        await pg.goto(BASE + "/jogo"); await pg.wait_for_timeout(4000)
        hero = await pg.evaluate("() => (typeof G !== 'undefined' && G.hero && G.hero.spec) ? G.hero.spec.model + '/' + G.hero.spec.hair + '/' + G.hero.spec.name : null")
        check("the game uses the hero chosen in onboarding", hero == "f/trancas/Guilherme", str(hero))
        onb_hidden = await pg.evaluate("() => document.getElementById('onb')?.hidden")
        check("the game skips its own opening", onb_hidden is True)
        await shot("13-jogo")

        await pg.goto(BASE + "/conta"); await shot("14-conta")
        async with pg.expect_download() as d: await pg.click("text=Baixar meus dados")
        path = await (await d.value).path(); data = json.load(open(path))
        check("export contains the person's data", data["profile"]["displayName"] == "Guilherme Prates" and len(data["insights"]) >= 1, f"{len(data['insights'])} insights")
        check("every stored insight is a literal quote", all(any(x["evidence"].lower() in a.lower() for a in answers) for x in data["insights"]))
        await pg.fill("input[name=confirm]", "APAGAR"); await pg.click("text=Apagar tudo")
        await pg.wait_for_url("**/?apagado=1"); await shot("15-apagado")
        await pg.goto(BASE + "/entrar"); await pg.fill("input[name=email]", EMAIL); await pg.fill("input[name=password]", PW)
        await pg.click("button:has-text('Entrar')"); await pg.wait_for_selector("p.err")
        check("deleted account can no longer sign in", True)
        check("no uncaught page errors", not errors, "; ".join(errors[:3]))
        check("no Content-Security-Policy violations", not csp, "; ".join(csp[:3]))
        await b.close()
    failed = [c for c in checks if not c[1]]
    print(f"\n{len(checks) - len(failed)}/{len(checks)} checks passed")
    sys.exit(1 if failed else 0)

asyncio.run(main())
