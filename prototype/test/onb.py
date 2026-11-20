import pathlib
import sys, asyncio
from playwright.async_api import async_playwright
O = str(pathlib.Path(__file__).resolve().parents[1] / 'out') + '/'
W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (390, 844)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2)
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto((pathlib.Path(__file__).resolve().parents[1] / 'refugio-life-quest.html').as_uri())
        await pg.wait_for_timeout(2500)
        tag = f'{W}_'
        await pg.screenshot(path=O + tag + '1_splash.png')
        await pg.click('#onbStartBtn'); await pg.wait_for_timeout(600)
        await pg.fill('#onbName', 'Guilherme Prates'); await pg.click('#onbAgeP'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=O + tag + '2_who.png')
        await pg.click('#onbWhoNext'); await pg.wait_for_timeout(900)
        await pg.screenshot(path=O + tag + '3_hero.png')
        await pg.click('button.model[data-model="f"]'); await pg.wait_for_timeout(500)
        await pg.screenshot(path=O + tag + '3b_hero_f.png', full_page=False)
        await pg.click('#onbHeroNext'); await pg.wait_for_timeout(1700)
        await pg.screenshot(path=O + tag + '4_axes.png')
        await pg.click('#onbAxesNext'); await pg.wait_for_timeout(700)
        box = await pg.locator('#onbWheel').bounding_box()
        for (fx, fy) in [(0.62, 0.2), (0.8, 0.45), (0.3, 0.7)]:
            await pg.mouse.click(box['x'] + box['width'] * fx, box['y'] + box['height'] * fy); await pg.wait_for_timeout(150)
        await pg.screenshot(path=O + tag + '5_wheel_partial.png')
        await pg.click('#onbFill'); await pg.wait_for_timeout(400)
        await pg.screenshot(path=O + tag + '5b_wheel_full.png')
        await pg.click('#onbWheelNext'); await pg.wait_for_timeout(700)
        await pg.screenshot(path=O + tag + '6_snap.png')
        await pg.click('#onbSnapNext'); await pg.wait_for_timeout(700)
        await pg.click('#onbChips button >> nth=0'); await pg.fill('#onbAns', 'Trabalho demais e quando chego em casa só quero deitar, aí o descanso de verdade nunca acontece.'); await pg.wait_for_timeout(400)
        await pg.screenshot(path=O + tag + '7_disc.png')
        for i in range(3):
            if await pg.locator('#onbAnsNext').is_disabled(): await pg.fill('#onbAns', 'Resposta de teste numero ' + str(i))
            await pg.click('#onbAnsNext'); await pg.wait_for_timeout(600)
        await pg.wait_for_timeout(20000)
        await pg.screenshot(path=O + tag + '8_done.png')
        await pg.click('#onbEnter'); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=O + tag + '9_world.png')
        print('name', await pg.evaluate('G.hero.spec.name + " " + G.hero.spec.model + " " + G.hero.spec.hair'))
        print('ERRORS', errs)
        await b.close()
asyncio.run(main())
