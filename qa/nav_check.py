import asyncio, json
from playwright.async_api import async_playwright
URL = "file:///workspace/work/voxconsult/web/index.html"

async def main():
    out = {}
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1440, "height": 900})
        errs = []
        pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        await pg.goto(URL + "#/send")
        await pg.wait_for_timeout(700)
        out["send_initial_step2_hidden"] = await pg.is_hidden("#review-grid")
        out["send_track_classes"] = await pg.eval_on_selector_all("#send-track li", "els=>els.map(e=>e.className)")
        await pg.click('.mode-tabs button[data-mode="responder"]')
        await pg.wait_for_timeout(500)
        out["tab_responder_url"] = pg.url
        out["reply_track_classes"] = await pg.eval_on_selector_all("#reply-track li", "els=>els.map(e=>e.className)")
        pins = pg.locator("#pin-inputs input")
        for i in range(6):
            await pins.nth(i).fill("482913"[i])
        await pg.click("#btn-pin")
        await pg.wait_for_timeout(900)
        await pg.click("#btn-back-mode")
        await pg.wait_for_timeout(500)
        out["back_to_reply_url"] = pg.url
        await pg.click('.mode-tabs button[data-mode="requester"]')
        await pg.wait_for_timeout(500)
        out["tab_requester_url"] = pg.url
        await pg.click('.topbar-link[href="#/inbox"]')
        await pg.wait_for_timeout(600)
        out["topbar_inbox_url"] = pg.url
        out["inbox_count"] = await pg.locator("#inbox-list .rcard").count()
        await pg.click('.inbox-head a[href="#/send"]')
        await pg.wait_for_timeout(500)
        out["send_url_again"] = pg.url
        await pg.click('#preset-grid .preset[data-preset="research"]')
        await pg.wait_for_timeout(500)
        out["research_q"] = await pg.locator("#review-list .rq").count()
        out["send_track_after_preset"] = await pg.eval_on_selector_all("#send-track li", "els=>els.map(e=>e.className)")
        await pg.click("#btn-preview-responder")
        await pg.wait_for_timeout(700)
        out["research_title"] = await pg.inner_text("#s-title")
        await pg.click("#btn-back-mode")
        await pg.wait_for_timeout(500)
        out["back_preserves_review"] = await pg.is_visible("#review-grid")
        out["back_preserves_q"] = await pg.locator("#review-list .rq").count()
        out["errors"] = errs
        await b.close()
    print(json.dumps(out, ensure_ascii=False, indent=2))

asyncio.run(main())
