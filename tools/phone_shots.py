"""README에 넣을 휴대폰 화면 사진을 찍는다. 결과: docs/phone_*.jpg. 사용: python phone_shots.py (화면을 바꾼 뒤 한 번)"""
import re
from playwright.sync_api import sync_playwright
from common import DIST, HERE, serve

if __name__ == "__main__":
    OUT = HERE / "docs"; OUT.mkdir(exist_ok=True); url = serve(DIST)
    with sync_playwright() as pw:
        p = pw.chromium.launch(channel="chrome").new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        def shot(name, top=None):
            p.evaluate("t=>scrollTo(0,t?document.querySelector(t).getBoundingClientRect().top+scrollY-14:0)", top)
            p.wait_for_function("document.fonts.status=='loaded'&&[...document.images].every(i=>i.complete)&&document.getAnimations().every(a=>a.playState!='running')"); p.screenshot(path=OUT / f"phone_{name}.jpg", type="jpeg", quality=82)
        p.goto(url); p.wait_for_selector("[data-ready]"); p.click('[data-no="9"]')
        while p.locator(".out").count() != 2: p.click("[data-do=other]")
        p.locator("h1").click(); shot("1_shrimp"); p.click("[data-way=ai]"); p.wait_for_function("document.querySelector('.say h2').textContent.includes('추천한')"); shot("2_ai"); p.click("[data-way=meal]"); p.click('[data-how="1"]'); shot("3_voice", ".voice")
        p.click("[data-do=eat]"); p.wait_for_url(re.compile("eat[.]html")); p.wait_for_selector("[data-ready]"); p.click("[data-tab=buy]"); p.locator(".answer [data-brand]").first.click(); shot("4_buy", ".desk")
        p.goto(url + "ask-dumpling.html"); p.wait_for_selector("[data-ready]"); shot("5_ask"); p.goto(url + "no-shrimp.html"); p.wait_for_selector("[data-ready]"); shot("6_avoid")
        p.goto(url + "give.html#2,9"); p.wait_for_selector(".line"); p.click("[data-do=basket]"); p.wait_for_function("document.querySelector('.say h2').textContent.includes('추천한')"); shot("7_give")
