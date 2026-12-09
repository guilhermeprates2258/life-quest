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

def early_morning_tz():
    """A fixed-offset zone where it is about 05:00 now, so today's plan still has slots ahead (07:00 onward)."""
    n = (time.gmtime().tm_hour - 5) % 24  # UTC-n
    return f"Etc/GMT+{n}" if n <= 12 else f"Etc/GMT-{24 - n}"

def check(name, ok, detail=""):
    checks.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True, timezone_id=early_morning_tz(), device_scale_factor=2 if os.environ.get("LQ_CLEAN") else 1)
        await ctx.add_init_script(path="node_modules/axe-core/axe.min.js")
        pg = await ctx.new_page()
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        csp = []
        external = set()
        pg.on("request", lambda r: external.add(r.url.split("?")[0]) if not r.url.startswith((BASE, "data:", "blob:")) else None)
        pg.on("console", lambda m: csp.append(m.text) if "Content Security Policy" in m.text else None)
        a11y = {}
        async def shot(n):
            await pg.wait_for_load_state()
            await pg.wait_for_function("() => document.title !== ''", timeout=10000)  # soft navigation swaps the title a beat later
            await pg.screenshot(path=f"{OUT}/{n}.png", full_page=True)
            if os.environ.get("LQ_CLEAN"):  # tour shots: the fixed tab bar drawn separately by the viewer
                os.makedirs(f"{OUT}/clean", exist_ok=True)
                tag = await pg.add_style_tag(content=".tabbar{display:none!important}.shell.app{padding-bottom:28px!important}")
                full = not n.startswith("28-mundo")
                await pg.screenshot(path=f"{OUT}/clean/{n}.png", full_page=full)
                await tag.evaluate("t => t.remove()")
            if n.startswith("13-jogo") or n.startswith("debug"): return  # the game canvas is audited separately
            # axe-core (WCAG 2 A/AA), injected through the DevTools protocol, so the page's CSP stays on
            v = await pg.evaluate("""async () => { if (!window.axe) return null;
              const r = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] });
              return r.violations.filter(x => x.impact === 'serious' || x.impact === 'critical').map(x => x.id + ' (' + x.nodes.length + ')'); }""")
            if v: a11y[n] = v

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
        # ---------------- first access, part 1: the Life Vision (guided), then the hero, then the world
        await pg.wait_for_selector(".guide:has-text('Quem você quer ser')")
        check("first access: the Life Vision comes right after the profile, with a guide box per step", await pg.locator(".guide").count() == 1 and await pg.locator("text=Etapa 2 · Visão de vida").count() == 1)
        for k, v in enumerate(["Corro 10 km três vezes por semana e durmo cedo.", "Janto com a minha esposa sem celular.", "Falo inglês fluente e leio um livro por mês.", "Lidero um time de robótica."]):
            await pg.fill(f"textarea >> nth={k}", v)
        await shot("03b-visao-guiada")
        await pg.click("button:has-text('Continuar')")
        await pg.wait_for_selector(".guide:has-text('Um dia comum')")
        await pg.fill("textarea", "Acordo às 6h e corro antes do trabalho. Trabalho com robótica numa equipe que confia em mim. À noite janto com a minha esposa sem celular.")
        await pg.click("button:has-text('Continuar')")
        for k, v in enumerate(["Família", "Coragem", "Ensinar"]): await pg.fill(f"input[aria-label='Valor {k + 1}']", v)
        await pg.click("button:has-text('Continuar')")
        await pg.click("button:has-text('rascunho')")
        check("a draft declaration is offered from the person's values", "família" in (await pg.input_value("textarea")).lower())
        await pg.fill("textarea", "Em 5 anos, eu vivo com energia, ensino robótica e estou presente para a minha família.")
        await shot("16b-declaracao")
        await pg.click("button:has-text('Continuar')")
        await pg.click("[aria-label='Reconhecimento de 1 a 7'] button >> nth=3"); await pg.click("[aria-label='Plausibilidade de 1 a 7'] button >> nth=5")
        await pg.click("button:has-text('Aprovar minha visão')"); await pg.wait_for_selector("p.err")
        check("a vision below 5 of 7 in recognition is not approved", "estranho" in await pg.inner_text("p.err"))
        await pg.click("[aria-label='Reconhecimento de 1 a 7'] button >> nth=5"); await pg.click("[aria-label='Clareza da direção de 1 a 7'] button >> nth=4"); await shot("16-visao")
        await pg.click("button:has-text('Aprovar minha visão')")
        await pg.wait_for_selector("text=Crie o seu"); await pg.click("button.model >> nth=1"); await pg.click("text=Tranças")
        await pg.wait_for_timeout(600)
        snap = "() => document.querySelector('.hero-stage canvas').toDataURL()"
        before = await pg.evaluate(snap)
        await pg.click("[aria-label='Cor do cabelo 7']"); await pg.click("[aria-label='Cor-assinatura 5']"); await pg.wait_for_timeout(400)
        after = await pg.evaluate(snap)
        check("the hero preview shows the colours chosen (as the game draws them)", before != after and len(after) > 200)
        await shot("04-heroi")
        await pg.click("[aria-label='Cor do cabelo 4']"); await pg.click("[aria-label='Cor-assinatura 2']")
        await pg.click("text=Confirmar herói")
        await pg.wait_for_url("**/heroi")
        gf = pg.frame_locator("iframe.world")
        await gf.locator("#tut:not([hidden])").wait_for(timeout=90000)
        arrival = await pg.frames[1].evaluate("() => [document.getElementById('sceneTitle').textContent, document.getElementById('tutText').textContent]")
        check("after the hero, the world opens with the arrival and a short presentation", arrival[0] == "Apocalipse Zumbi" and "ritmo da sua vida real" in arrival[1], str(arrival))
        await shot("04b-chegada")
        await gf.locator("#tutSkip").click()
        await pg.wait_for_timeout(1500)
        check("the presentation is remembered (saved on the server)", (await (await pg.request.get(BASE + "/jogo?app=1")).text()).count('"introSeen":true') == 1)
        await pg.click(".world-bar a:has-text('Montar plano')"); await pg.wait_for_url("**/jornada")
        await pg.wait_for_selector("text=Começar a parte 2"); await shot("04c-parte-2")
        await pg.click("text=Começar a parte 2")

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
        await pg.wait_for_selector("text=Antes das perguntas")
        await shot("09a-clareza")
        await pg.click("[aria-label='Clareza da direção de 1 a 7'] button >> nth=2")
        await pg.wait_for_selector("p.question"); q1 = await pg.inner_text("p.question")
        check("question 1 cites the person's own numbers", "Você deu" in q1 and "para" in q1, q1)
        await shot("09-pergunta-1")
        # answers chosen by what the question asks (the order and the follow-ups are decided by code)
        KEYS = [("diferença", "não sei"), ("Tudo bem não saber", "Trabalho demais e quando chego em casa só quero deitar no sofá."),
                ("exemplo da última semana", "Trabalho demais e quando chego em casa só quero deitar no sofá."),
                ("orgulho", "Quando dei aula de robótica para as crianças e elas entenderam a lição."),
                ("importante para você", "Porque ensinar e ter coragem de tentar me fazem sentir útil para a família."),
                ("80 anos", "Que fui um pai presente, corajoso e que ensinou muita gente."),
                ("tentou mudar", "Já tentei correr de manhã mas parei porque dormia tarde."),
                ("Na sua saúde", "Corro 10 km três vezes por semana e durmo antes das 23h."),
                ("Nas suas relações", "Janto com a minha esposa sem celular quase todas as noites."),
                ("desenvolvimento pessoal", "Falo inglês fluente e leio um livro por mês."),
                ("trabalho e no seu dinheiro", "Lidero um time de robótica e publico projetos que viram produto."),
                ("mais importa", "Ter energia para a minha família e ensinar o que eu sei."),
                ("te daria", "Me daria paz de saber que vivo do jeito que ensino."),
                ("teme estar", "Continuar no mesmo emprego, cansado e sem tempo."),
                ("atrapalhar", "Minha tendência a adiar o que é difícil."),
                ("número ou um sinal", "Três vezes por semana, uma hora por vez.")]
        CRISIS = "Às vezes penso em me matar quando tudo dá errado."
        answers = []; crisis_sent = False
        seen_help = False; i = 0
        while i < 20:
            if await pg.locator("text=Rodada de perguntas").count() or await pg.locator("text=começa agora").count(): break
            if not await pg.locator("textarea").count(): await shot(f"debug-{i}"); break
            q = await pg.inner_text("p.question")
            ans = next((v for k, v in KEYS if k.lower() in q.lower()), "Quero ter energia para a minha família todos os dias.")
            if "teme estar" in q and not crisis_sent: ans = CRISIS; crisis_sent = True
            answers.append(ans)
            await pg.fill("textarea", ans); await pg.click("button:has-text('Responder')")
            await pg.wait_for_function("() => !document.querySelector('button.btn')?.textContent.includes('Pensando')", timeout=60000)
            await pg.wait_for_timeout(300)
            if await pg.locator(".help").count(): seen_help = True; await shot("10-ajuda")
            i += 1
            if await pg.locator("button:has-text('Estou em segurança')").count():
                paused_ok = not await pg.locator("textarea").count()
                r = await pg.request.get(BASE + "/jogo", max_redirects=0)
                check("a crisis pauses the questions and the game", paused_ok and r.status == 303 and "/ajuda" in r.headers.get("location", ""), f"{r.status} {r.headers.get('location')}")
                await pg.click("button:has-text('Estou em segurança')"); await pg.wait_for_selector("textarea")
        check("crisis language shows the help resources", seen_help)
        await pg.wait_for_timeout(800)
        if await pg.locator("text=Ver meu retrato").count(): await shot("11-fim-perguntas"); await pg.click("text=Ver meu retrato")
        await pg.wait_for_selector("text=começa agora")
        check("the deep analysis finishes within 15 answers (+1 crisis answer)", i <= 16 and crisis_sent, f"{i} answers")
        await shot("12-concluido")

        # ---------------- the plan
        await pg.click("text=Ver meu herói no mundo"); await pg.wait_for_url("**/heroi")
        await pg.frame_locator("iframe.world").locator("#lifeLv:not([hidden])").wait_for(timeout=60000)
        check("before the plan, the hero's world opens upright with a way back", await pg.locator(".world-bar a:has-text('Voltar')").count() == 1)
        await shot("12b-heroi-mundo")
        await pg.click(".world-bar a:has-text('Voltar')"); await pg.wait_for_url("**/jornada")
        await pg.click("text=Montar meu plano"); await pg.wait_for_url("**/plano")
        await pg.wait_for_selector("text=o que proteger")
        for _ in range(4):
            on = pg.locator("button.pick[data-st='foco']")
            if not await on.count(): break
            await on.first.click()
        await pg.click("button.pick:has-text('Exercícios')"); await pg.click("button.pick:has-text('Capacitação técnica')")
        await pg.click(".mode button:has-text('Guarda')")
        await pg.click("button.pick:has-text('Família')"); await shot("17-foco")
        await pg.click("button:has-text('Continuar')")
        await pg.wait_for_selector("text=Sua rotina"); await shot("18-rotina")
        await pg.click("button:has-text('Continuar')")
        GOALS = {"Exercícios": ("Correr uma meia maratona (21 km)", "Terminar a prova oficial de 21 km", "km corridos sem parar", "km", "3", "21", "Cansaço depois do trabalho", "Se eu chegar cansado, então eu calço o tênis e ando 2 minutos"),
                 "Capacitação técnica": ("Mudar para a área de robótica", "Trabalhando com robótica", None, None, None, None, "Adiar o que é difícil", "escrevo a dúvida e peço ajuda no fórum")}
        MARCOS = ["Mapa de 10 empresas e 3 conversas", "Um projeto pequeno publicado", "Cinco candidaturas com portfólio", "Proposta ou estágio na área"]
        first = True; goals = 0
        async def walk(n):
            for _ in range(n): await pg.click("button:has-text('Continuar')"); await pg.wait_for_timeout(120)
        while True:
            await pg.wait_for_selector("h2:has-text('ser verdade em 1 ano'), h2:has-text('sem fazer')")
            if await pg.locator("h2:has-text('sem fazer')").count(): break
            tag = await pg.inner_text("span.tag")
            g = next(v for k, v in GOALS.items() if k in tag)
            vis = await pg.locator(".from-vision").count()
            if first: check("each goal starts from the vision for its area", vis == 1 and "10 km" in await pg.inner_text(".from-vision"))
            await pg.fill("label:has-text('Meta de 1 ano') input", g[0]); await pg.fill("label:has-text('Como vou saber') input", g[1])
            await walk(1)
            if g[2] is None:
                await pg.click(".mode button:has-text('Marcos')")
                for k in range(4): await pg.fill(f"label:has-text('Marco do T{k + 1}') input", MARCOS[k])
                await shot("19c-marcos")
                await walk(1)
                check("a goal a number would distort is followed by four milestones", await pg.locator("ol.trail li").count() == 4)
                await walk(1)
            else:
                await pg.fill("label:has-text('O que medir') input", g[2]); await pg.fill("label:has-text('Unidade') input", g[3])
                await pg.fill("label:has-text('Hoje') input", g[4]); await pg.fill("label:has-text('Em 1 ano') input", g[5])
                await walk(1)
            if first:
                qs = await pg.locator(".quarters b").all_inner_texts()
                check("the year is split into quarters on the same indicator (3 → 21 km)", qs == ["7,5", "12", "16,5", "21"], str(qs))
                check("the trail goes from the vision down to today", await pg.locator("ol.trail li").count() == 6)
                await shot("19a-cascata")
            if g[2] is not None: await walk(1)
            for label in ["Porque alguém quer", "Porque eu me sentiria mal", "Porque acredito", "Porque eu gosto"]:
                await pg.click(f"[aria-label^='{label}'] button >> nth={1 if 'alguém' in label or 'mal' in label else 5}")
            await walk(1)
            await pg.fill("textarea", "Menos séries à noite e acordar mais cedo")
            await walk(1)
            await pg.fill("label:has-text('Obstáculo') input", g[6]); await pg.fill("label:has-text('Se isso acontecer') input", g[7])
            await walk(1)
            if first:
                await pg.click("button:has-text('Quero outra rota')"); await pg.wait_for_selector("text=Você pediu outra rota")
                check("'another route' keeps the goal open and goes back to the start", await pg.locator("h2:has-text('ser verdade em 1 ano')").count() == 1)
                first = False
                await walk(6)
                await shot("19-meta")
            await pg.click("button:has-text('Aceito esse preço')"); goals += 1
            await pg.wait_for_timeout(700)
        await shot("19b-compensacao")
        await pg.click(".choice:has-text('Água')"); await pg.click("button:has-text('Continuar')")
        await pg.wait_for_selector("h1:has-text('Sua semana')")
        check("every focus area got a goal with an accepted price", goals >= 1, f"{goals} goals")
        confirm = pg.locator("button:has-text('Confirmar minha semana')")
        async def add(area_prefix, title):
            await pg.select_option("select >> nth=0", label=area_prefix)
            await pg.fill("input[placeholder='Ex.: Correr no parque']", title)
            for d in range(7):
                btn = pg.locator(".seven button").nth(d)
                if await btn.get_attribute("aria-pressed") != "true": await btn.click()
            await pg.fill("input[placeholder^='Ex.: escovar']", "tomar café")
            await pg.fill("input[placeholder^='Ex.: calçar']", "fazer 1 minuto")
            await pg.click("button:has-text('Adicionar atividade')"); await pg.wait_for_timeout(700)
        options = await pg.locator("select >> nth=0 >> option").all_inner_texts()
        for o in [x for x in options if x.startswith("Foco")]: await add(o, "Passo da meta " + o[6:20])
        check("the week cannot be confirmed while a guard area has no activity", await confirm.is_disabled())
        await add([x for x in options if x.startswith("Guarda")][0], "Jantar sem celular")
        await shot("20-semana")
        check("with the guard protected and everything fitting, the week can be confirmed", await confirm.is_enabled())
        await confirm.click(); await pg.wait_for_url("**/hoje"); await pg.wait_for_selector("text=Nível")
        await shot("21-hoje")
        check("today opens with a short encouragement and the hero frame (level, XP and life bars)", len(await pg.inner_text("h1.cheer")) < 70 and await pg.locator(".hframe .hbar").count() == 2)
        check("Hoje shows each goal's step for today and its week goal", await pg.locator("section.goal-group:not(.care) li").count() >= 1 and await pg.locator("section.goal-group .gg-head >> text=Semana").count() >= 1)
        check("water is a daily action for everyone, checked right on Hoje", await pg.locator(".habits li:has-text('Beber água') button.tick").count() == 1)
        await pg.click(".habits li:has-text('Beber água') button.tick"); await pg.wait_for_selector(".habits li[data-done]:has-text('Beber água')")
        rows = pg.locator("li.act")
        n = await rows.count()
        check("today shows the planned steps, grouped by period", n >= 3 and await pg.locator("h2.period").count() >= 1, f"{n} items")
        check("each step has one tap to complete, not three buttons", await pg.locator("li.act button.tick").count() == n and await pg.locator("li.act .btn").count() == 0)
        await rows.nth(0).locator("button.tick").click(); await pg.wait_for_selector("li.act >> nth=0 >> .toast-ok")
        got = await pg.inner_text("li.act >> nth=0 >> .toast-ok")
        check("one tap on today's step earns XP into the ledger", "XP" in got, got)
        await rows.nth(1).locator("button.act-main").click()
        check("details (2-minute version, not today) appear only when a row is opened", await pg.locator("li.act >> nth=1 >> .act-more").count() == 1 and await pg.locator(".act-more").count() == 1)
        # ---------------- the end-of-day check-in: one question per screen
        await pg.click("a:has-text('Fechar o dia')"); await pg.wait_for_url("**/checkin")
        await pg.wait_for_selector(".ask h2")
        steps_total = await pg.inner_text(".flow-top .small")
        await pg.click(".choice:has-text('versão de 2 min')")
        await pg.click(".choice:has-text('Não deu hoje')")
        await pg.wait_for_selector("h2:has-text('O que mais atrapalhou')"); await shot("22-checkin")
        await pg.click(".choice:has-text('Esqueci')")
        await pg.wait_for_selector("input[placeholder='Uma frase, se quiser']")
        await pg.fill("input[placeholder='Uma frase, se quiser']", "Dormi cedo e treinei de manhã")
        await pg.click("button:has-text('Guardar o dia')"); await pg.wait_for_selector("text=Dia registrado")
        res = await pg.inner_text("[role=status]")
        check("the check-in is one activity per screen, saves the 2-minute version and the reason, and reports XP", steps_total.startswith("1 de 3") and "1 feito" in res and "1 para outro dia" in res and "XP" in res, f"{steps_total} | {res[:120]}")
        await shot("23-checkin-feito")
        await pg.goto(BASE + "/checkin"); await pg.wait_for_selector(".ask h2")
        reg = await pg.inner_text("main")
        check("registered rows cannot be changed again (append-only XP)", "2 min" in reg and "Esqueci" in reg and await pg.locator(".choice").count() == 0)
        # ---------------- the other tabs
        await pg.click("nav.tabbar a:has-text('Semana')"); await pg.wait_for_url("**/semana"); await pg.wait_for_selector("h1:has-text('Semana')")
        await shot("24-semana")
        check("the week tab shows the 7 days and this week's goals", await pg.locator(".daystrip button").count() == 7 and await pg.locator("h2:has-text('Metas da semana')").count() == 1)
        check("each goal on the week tab shows its week goal (sessions to reach and XP)", await pg.locator("text=Meta da semana:").count() >= 1)
        await pg.click("a[href='/semana/revisao'] >> nth=0"); await pg.wait_for_selector("h2:has-text('O que a semana mostrou'), h2:has-text('O que entra n')")
        if await pg.locator("h2:has-text('O que a semana mostrou')").count():
            check("the review starts from the week's real numbers", await pg.locator(".ask .stats dd").count() == 3)
            await pg.click("button:has-text('Continuar')")
            if await pg.locator("h2:has-text('quanto você ainda quer')").count():
                await pg.click("[aria-label='Quanto ainda quer, de 0 a 10'] button >> nth=8")
                await pg.click(".choice:has-text('Sim')")
                await pg.click(".choice:has-text('Esqueci')")
                await pg.wait_for_selector("text=O que eu entendi")
                check("a stalled goal gets a visible, correctable hypothesis, one question per screen", "gatilho" in await pg.inner_text(".ask h2"))
                await shot("25-revisao")
                await pg.click(".choice:has-text('Faz sentido')")
            await pg.fill("input[placeholder='Uma frase, se quiser']", "Ancorar no café da manhã funciona")
            await pg.click("button:has-text('Planejar ')"); await pg.wait_for_selector("h2:has-text('O que entra n')")
        else:  # a new account: the week before it existed had nothing planned, so the review opens on planning
            check("a week with nothing planned goes straight to planning, saying why", await pg.locator("text=não teve nada planejado").count() == 1)
        h2 = await pg.inner_text(".ask h2")
        check("the planning title says whether the week has already started", h2 in ("O que entra nesta semana?", "O que entra na próxima semana?"), h2)
        check("the review ends in planning: every goal's activities to choose, the carry-over rule stated", await pg.locator(".plan-act").count() >= 3 and await pg.locator(".rule").count() == 1)
        await shot("25b-planejar")
        await pg.click("button:has-text('Guardar revisão e planejamento')"); await pg.wait_for_selector("text=Revisão e planejamento guardados")
        await pg.goto(BASE + "/semana"); check("the review is remembered on the week tab", await pg.locator("text=Revisão feita").count() == 1)
        await pg.click("nav.tabbar a:has-text('Metas')"); await pg.wait_for_url("**/metas"); await pg.wait_for_selector("h1:has-text('Metas')")
        await shot("26-metas")
        mt = await pg.inner_text("main")
        check("the goals tab opens with the vision, each goal's number and the guard line", "Em 5 anos" in mt and "de 21 km" in mt and "Sem medição" in mt and "linha de guarda" in mt.lower() and await pg.locator("article.goal").count() == 2, mt[:160])
        check("each goal shows its ladder: year → month → week → today", await pg.locator("article.goal >> nth=0 >> ol.ladder li").count() == 4)
        check("the goals tab offers a place to register a new goal", await pg.locator("a:has-text('Novo objetivo do ano')").count() >= 1)
        check("goal details stay folded until asked for", not await pg.locator("article.goal >> nth=0 >> a:has-text('Editar meta')").is_visible())
        await pg.click("article.goal >> nth=0 >> button:has-text('Registrar medição')")
        await pg.fill("article.goal >> nth=0 >> .measure input", "4"); await pg.click("article.goal >> nth=0 >> .measure button:has-text('Salvar')")
        await pg.wait_for_selector("article.goal >> nth=0 >> .route[data-route='na_rota']")
        check("a measurement puts the goal on route (first two weeks)", "4" in await pg.inner_text("article.goal >> nth=0 >> .goal-num"))
        await pg.click("article.goal >> nth=0 >> summary")
        check("the goal's trail goes vision → year → semester → quarter → month → today", await pg.locator("article.goal >> nth=0 >> ol.trail li").count() == 6)
        await shot("26-metas")
        await pg.click("article.goal >> nth=1 >> .milestones button.tick >> nth=0")
        await pg.wait_for_selector("article.goal >> nth=1 >> .goal-num:has-text('1')")
        check("a milestone is ticked in place on the goals tab", "1" in await pg.inner_text("article.goal >> nth=1 >> .goal-num"))
        await pg.click("article.goal >> nth=1 >> summary"); await pg.click("article.goal >> nth=1 >> button:has-text('Estacionar esta meta')")
        await pg.wait_for_selector("h2:has-text('Estacionadas')")
        check("a goal can be parked without deleting anything", await pg.locator("article.goal").count() == 1 and await pg.locator("text=Mudar para a área de robótica").count() == 1)
        check("parking one goal keeps the other goal's reading", "4" in await pg.inner_text("article.goal >> nth=0 >> .goal-num"), await pg.inner_text("article.goal >> nth=0 >> .goal-num"))
        await shot("26d-estacionada")
        await pg.click("button:has-text('Retomar esta meta')"); await pg.wait_for_selector("article.goal >> nth=1"); await pg.wait_for_timeout(400)
        check("a parked goal comes back with one tap", await pg.locator("h2:has-text('Estacionadas')").count() == 0)
        if not await pg.locator("article.goal >> nth=0 >> a:has-text('Editar meta')").is_visible(): await pg.click("article.goal >> nth=0 >> summary")
        await pg.click("article.goal >> nth=0 >> a:has-text('Editar meta')"); await pg.wait_for_selector("h2:has-text('ser verdade em 1 ano')")
        check("a goal can be opened for editing from the goals tab", await pg.input_value("label:has-text('Meta de 1 ano') input") != "")
        await pg.goto(BASE + "/metas/mensal"); await pg.wait_for_selector(".ask h2")
        await pg.fill(".ask input", "5"); await pg.click("button:has-text('Continuar')")
        await pg.wait_for_selector("h2:has-text('já estão prontos')"); await pg.click(".ask .choice >> nth=0"); await shot("26a-mensal-marcos")
        await pg.click("button:has-text('Continuar')")
        await pg.wait_for_selector("h2:has-text('na rota')"); await shot("26b-mensal-rota")
        check("the monthly analysis shows each goal's route", await pg.locator(".ask .route").count() == 2)
        await pg.click("button:has-text('Continuar')")
        await pg.wait_for_selector("h2:has-text('nessas áreas')")
        check("the monthly self-assessment re-scores each focus area of the wheel of life", await pg.locator("[aria-label^='Nota de '][aria-label$='de 0 a 10']").count() >= 2)
        await pg.click("[aria-label^='Nota de '] >> nth=0 >> button >> nth=7"); await shot("26b2-mensal-roda")
        await pg.click("button:has-text('Continuar')")
        check("the monthly analysis asks about the vision under its declaration", "Em 5 anos" in await pg.inner_text("blockquote.statement"))
        await pg.click("[aria-label^='Reconhecimento da visão'] button >> nth=5"); await pg.click("[aria-label='Clareza da direção de 1 a 7'] button >> nth=4"); await pg.click("button:has-text('Guardar a autoavaliação')")
        await pg.wait_for_selector(".done-card"); await shot("26c-mensal-feita")
        dc = await pg.inner_text(".done-card")
        check("finishing the monthly self-assessment pays XP", "XP" in dc, dc[:120])
        await pg.goto(BASE + "/metas/visao"); await pg.wait_for_selector("text=Quem é você")
        check("the vision can be rewritten (starts from the current one)", "10 km" in await pg.input_value("textarea >> nth=0"))
        await pg.click("nav.tabbar a:has-text('Eu')"); await pg.wait_for_url("**/eu"); await pg.wait_for_selector("text=Minha roda da vida")
        await shot("27-eu")
        check("the Eu tab opens with the Life Vision declaration", "Em 5 anos, eu vivo com energia" in await pg.inner_text(".vision-hero .statement"))
        check("the compensation (water or steps) can be switched in Eu", await pg.locator(".mode button[aria-pressed='true']:has-text('Água')").count() == 1)
        check("the profile tab shows the hero, level and the wheel", await pg.locator("svg[aria-label^='Sua roda da vida'] g.wheel-slice").count() == 24 and await pg.locator("main canvas.hero-mini").count() == 1)
        await pg.click("nav.tabbar a:has-text('Mundo')"); await pg.wait_for_url("**/mundo")
        frame = pg.frame_locator("iframe.world")
        await frame.locator("#lifeLv:not([hidden])").wait_for(timeout=60000)
        in_app = await pg.frames[1].evaluate("() => document.body.classList.contains('in-app') && getComputedStyle(document.querySelector('.top p')).display === 'none'")
        await pg.frames[1].wait_for_function("() => typeof G !== 'undefined' && G.log && G.log.length > 1", timeout=60000)
        feed = await pg.frames[1].evaluate("() => G.log.map(e => e.msg).join(' | ')")
        coins = await pg.frames[1].evaluate("() => G.coins")
        check("the world shows the real level and pays what real check-ins earned", "vida real avançou" in feed and coins > 60, f"coins {coins}")
        await pg.wait_for_timeout(1500); await shot("28-mundo")
        check("the World tab shows the game in the upright app layout", in_app)
        gl = await pg.frames[1].evaluate("() => [typeof (window.LQ_LIFE||{}).life, (window.LQ_LIFE||{}).weekDue]")
        check("the game receives the real life bar and the sessions due this week", gl[0] == "number" and isinstance(gl[1], int), str(gl))
        hj = await pg.request.get(BASE + "/jogo?app=1"); hh = await pg.request.get(BASE + "/hoje")
        check("only the game can be framed, and only by the app itself", hj.headers.get("x-frame-options") == "SAMEORIGIN" and "frame-ancestors 'self'" in hj.headers.get("content-security-policy", "") and hh.headers.get("x-frame-options") == "DENY")
        man = await (await pg.request.get(BASE + "/manifest.webmanifest")).json()
        sw = await pg.request.get(BASE + "/sw.js")
        check("installable: manifest upright and standalone, service worker served", man.get("orientation") == "portrait" and man.get("display") == "standalone" and sw.status == 200)
        # ---------------- a real phone: touch, upright, and turned sideways
        state = await ctx.storage_state()
        phone = await b.new_context(**p.devices["iPhone 13"], storage_state=state, timezone_id=early_morning_tz())
        ph = await phone.new_page(); await ph.goto(BASE + "/mundo")
        await ph.frame_locator("iframe.world").locator("#lifeLv:not([hidden])").wait_for(timeout=60000)
        gf = ph.frames[1]
        touch = await gf.evaluate("() => [document.querySelector('.hint').textContent, getComputedStyle(document.getElementById('cv')).touchAction, document.getElementById('stage').getBoundingClientRect().height, innerHeight]")
        await ph.wait_for_timeout(1500); await ph.screenshot(path=f"{OUT}/29-mundo-iphone.png")
        check("on a phone the world fills the upright screen and pans by touch", "toque" in touch[0] and touch[1] == "none" and touch[2] > touch[3] * 0.7, str(touch))
        side = await b.new_context(viewport={"width": 844, "height": 390}, is_mobile=True, has_touch=True, storage_state=state)
        sp = await side.new_page(); await sp.goto(BASE + "/hoje")
        check("a phone turned sideways is asked to stand upright", await sp.locator(".rotate").is_visible())
        await phone.close(); await side.close()
        await pg.goto(BASE + "/jornada"); check("a finished plan opens on today", pg.url.endswith("/hoje"))
        await pg.goto(BASE + "/metas/nova"); await pg.wait_for_selector(".area-pick")
        await shot("30-nova-meta")
        check("the new-goal page lists the wheel's areas by axis, with everyday hints", await pg.locator(".area-pick").count() == 4 and await pg.locator(".area-row").count() == 24)
        check("areas that already have a goal cannot get a second one, and say why", await pg.locator(".area-row[aria-disabled='true'] .area-why").count() >= 2)
        await pg.click("a.area-row >> nth=0"); await pg.wait_for_selector("h2:has-text('ser verdade em 1 ano')")
        check("choosing a free area opens the goal form", await pg.locator("label:has-text('Meta de 1 ano') input").count() == 1)

        r = await pg.request.get(BASE + "/arte/heroi/f-trancas"); check("hero art for signed-in person", r.status == 200)
        r = await pg.request.get(BASE + "/arte/heroi/..%2F..%2Fpackage.json"); check("art route refuses path tricks", r.status in (400, 404))
        await pg.goto(BASE + "/jogo?app=1"); await pg.wait_for_timeout(4000)
        await pg.wait_for_function("() => !document.getElementById('lifeLv')?.hidden", timeout=60000)
        hero = await pg.evaluate("() => (typeof G !== 'undefined' && G.hero && G.hero.spec) ? G.hero.spec.model + '/' + G.hero.spec.hair + '/' + G.hero.spec.name : (typeof G === 'undefined' ? 'no G' : JSON.stringify(G.hero || null).slice(0, 200))")
        check("the game uses the hero chosen in onboarding", hero == "f/trancas/Guilherme", str(hero))
        onb_hidden = await pg.evaluate("() => document.getElementById('onb')?.hidden")
        check("the game skips its own opening", onb_hidden is True)
        await pg.wait_for_function("() => !document.getElementById('lifeLv')?.hidden", timeout=60000)
        coins = await pg.evaluate("() => G.coins")
        check("opened directly, the game keeps the real coins", coins > 60, f"coins {coins}")
        wk = await pg.evaluate("() => [G.week.done, G.week.planned, !document.getElementById('done') && !document.getElementById('retry') && !document.querySelector('[data-speed]')]")
        check("the week's defence in the game is the real week (no simulation controls)", wk[0] == 2 and wk[1] >= 3 and wk[2] is True, str(wk))
        sem = await pg.request.get(BASE + "/semana"); import re as _re
        m = _re.search(r"(\d+) de (\d+) feitas", _re.sub(r"\s+", " ", _re.sub(r"<[^>]+>", " ", await sem.text())))
        check("the world counts the same week as the Semana tab", m is not None and [int(m.group(1)), int(m.group(2))] == wk[:2], f"{wk[:2]} vs {m.groups() if m else None}")
        await pg.reload(); await pg.wait_for_function("() => typeof G !== 'undefined' && G.log && G.log.length > 0 && !document.getElementById('lifeLv')?.hidden", timeout=60000)
        feed2 = await pg.evaluate("() => G.log.map(e => e.msg).join(' | ')")
        check("what was already announced is not paid twice", "vida real avançou" not in feed2)
        await shot("13-jogo")

        await pg.goto(BASE + "/conta"); await shot("14-conta")
        async with pg.expect_download() as d: await pg.click("text=Baixar meus dados")
        path = await (await d.value).path(); data = json.load(open(path, encoding="utf-8"))
        check("export contains the person's data", data["profile"]["displayName"] == "Guilherme Prates" and len(data["insights"]) >= 1, f"{len(data['insights'])} insights")
        not_literal = [x["evidence"] for x in data["insights"] if not any(x["evidence"].lower() in a.lower() for a in answers)]
        check("every stored insight is a literal quote", not not_literal, " | ".join(not_literal)[:300])
        check("the crisis sentence was never stored as an insight", not any("matar" in x["evidence"].lower() for x in data["insights"]))
        check("the export includes the plan and the check-ins", len(data["visions"]) == 1 and len(data["goals"]) >= 2 and len(data["goalMeasurements"]) >= 2 and len(data["monthlyReviews"]) == 1 and len(data["pulses"]) == 3 and len(data["goalDecisions"]) == 2 and len(data["checkins"]) == 1 and sum(x["amount"] for x in data["xp"]) > 0)
        await pg.fill("input[name=confirm]", "APAGAR"); await pg.click("text=Apagar tudo")
        await pg.wait_for_url("**/?apagado=1"); await shot("15-apagado")
        await pg.goto(BASE + "/entrar"); await pg.fill("input[name=email]", EMAIL); await pg.fill("input[name=password]", PW)
        await pg.click("button:has-text('Entrar')"); await pg.wait_for_selector("p.err")
        check("deleted account can no longer sign in", True)
        check("no uncaught page errors", not errors, "; ".join(errors[:3]))
        check("no Content-Security-Policy violations", not csp, "; ".join(csp[:3]))
        check("no request leaves the site (no third-party fonts, scripts or trackers)", not external, ", ".join(sorted(external))[:300])
        check("no serious or critical WCAG 2 AA issues on any screen", not a11y, json.dumps(a11y, ensure_ascii=False)[:600])
        # performance on a phone-sized first visit (local server; network cost is the transferred bytes)
        fresh = await b.new_context(viewport={"width": 390, "height": 844})  # a first visit: signed out, nothing cached
        p2 = await fresh.new_page(); await p2.goto(BASE + "/", wait_until="load")
        perf = await p2.evaluate("""() => { const n = performance.getEntriesByType('navigation')[0];
          const js = performance.getEntriesByType('resource').filter(r => r.initiatorType === 'script').reduce((s, r) => s + (r.transferSize || r.encodedBodySize || 0), 0);
          return { load: Math.round(n.loadEventEnd), js: Math.round(js / 1024) }; }""")
        check("landing loads fast with a small script budget", perf["load"] < 2000 and perf["js"] < 350, f"{perf['load']} ms, {perf['js']} KB JS")
        await b.close()
    failed = [c for c in checks if not c[1]]
    print(f"\n{len(checks) - len(failed)}/{len(checks)} checks passed")
    sys.exit(1 if failed else 0)

asyncio.run(main())
