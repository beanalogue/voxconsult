import asyncio, json, os
from playwright.async_api import async_playwright

ROOT = "/workspace/work/voxconsult"
URL = "https://beanalogue.github.io/voxconsult/"
OUT = os.path.join(ROOT, "qa")

async def collect(page, errors, failed):
    page.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type == "error" else None)
    page.on("requestfailed", lambda r: failed.append(f"{r.url} :: {r.failure}"))

async def shot(page, name):
    await page.evaluate("window.scrollTo(0, 0)")
    await page.wait_for_timeout(180)
    await page.screenshot(path=os.path.join(OUT, name), full_page=True)

async def check_overflow(page):
    return await page.evaluate("""() => {
        const skip = ['.drawer', '.drawer-panel', '.drawer-head', '.drawer-note', '.drawer-tabs', '.drawer-body', '.drawer-foot', '.issue table'];
        const bad = Array.from(document.querySelectorAll('body *'))
          .filter(el => !skip.some(s => el.closest(s)) && getComputedStyle(el).position !== 'fixed')
          .filter(el => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
          .slice(0, 6)
          .map(el => el.tagName + '.' + (el.className || '').toString().split(' ')[0] + ':' + Math.round(el.getBoundingClientRect().right));
        return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, offenders: bad };
    }""")

async def main():
    errors, failed = [], []
    report = {}
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=["--font-render-hinting=none"])

        # ── desktop requester flow ─────────────────────────────
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await collect(page, errors, failed)
        await page.goto(URL)
        await page.wait_for_timeout(900)
        await shot(page, "live-two-desktop-01-start.png")
        report["desktop_start_font"] = await page.evaluate("() => getComputedStyle(document.querySelector('.hero h1')).fontFamily")
        report["desktop_start_overflow"] = await check_overflow(page)
        await page.click('.mode-card[data-mode-card="requester"] .btn')
        await page.wait_for_timeout(600)
        report["desktop_send_url"] = page.url
        await shot(page, "live-two-desktop-02-send.png")

        await page.click('#preset-grid .preset[data-preset="policy"]')
        await page.wait_for_timeout(700)
        report["review_visible"] = await page.is_visible("#review-grid")
        report["review_questions"] = await page.locator("#review-list .rq").count()
        report["review_greet_len"] = await page.eval_on_selector("#review-greet", "el => el.value.length")
        await shot(page, "live-two-desktop-03-review.png")

        # edit greeting + a question, add a question
        greet_value = await page.eval_on_selector("#review-greet", "el => el.value")
        await page.fill("#review-greet", greet_value + " 오늘은 특히 참여 시점을 함께 짚어 보겠습니다.")
        await page.fill('#review-list .rq:nth-child(1) .rq-input', '이번 개정안에서 의뢰기관이 가장 먼저 정해야 할 것은 무엇이라고 보십니까?')
        await page.fill('#add-q-input', '지자체 담당자의 실제 업무량은 어느 정도 늘어납니까?')
        await page.press('#add-q-input', 'Enter')
        await page.wait_for_timeout(400)
        report["review_questions_after_add"] = await page.locator("#review-list .rq").count()
        report["added_q_visible"] = await page.is_visible("text=지자체 담당자의 실제 업무량은")
        report["review_count_text"] = await page.inner_text("#review-count")
        await shot(page, "live-two-desktop-04-review-edited.png")

        await page.click("#btn-issue")
        await page.wait_for_timeout(500)
        report["invite_visible"] = await page.is_visible("#send-invite")
        report["invite_pin"] = await page.inner_text("#invite-pin")
        report["invite_link"] = await page.inner_text("#invite-link")
        await shot(page, "live-two-desktop-05-invite.png")

        await page.click("#btn-preview-responder")
        await page.wait_for_timeout(900)
        report["preview_url"] = page.url
        report["preview_greet"] = await page.inner_text("#opening-greet")
        report["preview_back_visible"] = await page.is_visible("#btn-back-mode")
        await shot(page, "live-two-desktop-06-opening.png")

        await page.click("#btn-ask-toggle")
        await page.click("#ask-chips .ask-chip")
        await page.wait_for_timeout(700)
        report["ask_answer"] = (await page.inner_text("#ask-thread .ask-a"))[:60]
        await shot(page, "live-two-desktop-07-ask.png")
        await page.click("#btn-begin")
        await page.wait_for_timeout(700)
        report["q1_text"] = await page.inner_text("#q-text")
        report["q1_is_edited"] = '의뢰기관이 가장 먼저' in report["q1_text"]
        report["rail_count"] = await page.locator("#rail-list li").count()
        await shot(page, "live-two-desktop-08-q1.png")
        await page.fill("#answer-input", "참여의 법적 성격을 먼저 정해야 합니다. 권고를 유지할지 의무로 갈지에 따라 뒤의 절차가 모두 달라집니다.")
        await page.click("#btn-submit")
        await page.wait_for_timeout(600)
        await page.click("#btn-finish")
        await page.wait_for_timeout(2900)
        report["output_url"] = page.url
        await shot(page, "live-two-desktop-09-output.png")

        await page.click('.output-actions a[href="#/inbox"]')
        await page.wait_for_timeout(800)
        report["inbox_cards"] = await page.locator("#inbox-list .rcard").count()
        report["inbox_fresh"] = await page.locator("#inbox-list .rcard.is-fresh").count()
        report["inbox_response"] = await page.inner_text("#inbox-response")
        report["inbox_title"] = await page.inner_text("#inbox-title")
        await page.locator("#inbox-list .rcard.is-fresh details.doc-box").first.click()
        await page.wait_for_timeout(300)
        report["inbox_paper_open"] = await page.locator("#inbox-list .rcard.is-fresh .mp-title").first.is_visible()
        await page.locator("#inbox-list .rcard.is-fresh details.doc-box").nth(1).click()
        await page.wait_for_timeout(300)
        await shot(page, "live-two-desktop-10-inbox.png")
        report["inbox_q_count"] = await page.locator("#inbox-list .rcard.is-fresh .iv-list li").count()
        report["inbox_overflow"] = await check_overflow(page)
        try:
            async with page.expect_download(timeout=8000) as dl:
                await page.click('#inbox-list .rcard.is-fresh [data-dl-form="0"]')
            d = await dl.value
            report["download_form_name"] = d.suggested_filename
        except Exception as e:
            report["download_form_name"] = "FAILED: " + str(e)[:120]
        try:
            async with page.expect_download(timeout=8000) as dl2:
                await page.click('#inbox-list .rcard.is-fresh [data-dl-iv="0"]')
            d2 = await dl2.value
            report["download_iv_name"] = d2.suggested_filename
        except Exception as e:
            report["download_iv_name"] = "FAILED: " + str(e)[:120]

        # panel from inbox
        await page.click('.inbox-foot a[href="#/panel"]')
        await page.wait_for_timeout(600)
        report["panel_url"] = page.url
        await shot(page, "live-two-desktop-11-panel.png")

        # responder flow from scratch
        await page.goto(URL + "#/reply")
        await page.wait_for_timeout(800)
        await shot(page, "live-two-desktop-12-reply.png")
        pins = page.locator("#pin-inputs input")
        for i in range(6):
            await pins.nth(i).fill("482913"[i])
        await page.click("#btn-pin")
        await page.wait_for_timeout(1200)
        report["pin_url"] = page.url
        report["pin_greet_neutral"] = await page.inner_text("#opening-greet")
        report["back_label_invite"] = await page.inner_text("#btn-back-mode")
        report["pin_session_pin"] = await page.inner_text("#pin")
        await page.click("#btn-begin")
        await page.wait_for_timeout(600)
        await page.fill("#answer-input", "참여의 법적 성격이 핵심이고, 그다음이 참여 시점과 인력이 없는 지자체의 지원입니다.")
        await page.click("#btn-submit")
        await page.wait_for_timeout(500)
        await page.click("#btn-finish")
        await page.wait_for_timeout(2900)
        report["pin_output_url"] = page.url
        await shot(page, "live-two-desktop-13-output-from-pin.png")

        # direct upload path
        await page.goto(URL + "#/reply")
        await page.wait_for_timeout(700)
        with open("/tmp/자문요청서_지역보건계획.hwpx", "w", encoding="utf-8") as f:
            f.write("demo")
        await page.set_input_files("#r-file-input", "/tmp/자문요청서_지역보건계획.hwpx")
        await page.wait_for_timeout(400)
        report["r_file_name"] = await page.inner_text("#r-file-name")
        report["r_start_enabled"] = await page.is_enabled("#r-btn-start")
        await shot(page, "live-two-desktop-14-reply-upload.png")
        await page.click("#r-btn-start")
        await page.wait_for_timeout(900)
        report["upload_url"] = page.url
        report["upload_file_in_rail"] = await page.inner_text("#parse-list")

        # paste path
        await page.goto(URL + "#/reply")
        await page.wait_for_timeout(600)
        await page.fill("#r-paste", "안녕하세요. 지역보건의료계획 지침 개정안과 관련하여 한의약 부문 참여 조항의 법적 성격과 참여 시점에 대한 자문을 요청드립니다.")
        await page.click("#r-btn-paste")
        await page.wait_for_timeout(900)
        report["paste_url"] = page.url
        report["paste_title"] = await page.inner_text("#s-title")
        await page.close()

        # ── mobile ────────────────────────────────────────────
        m = await browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        merr, mfail = [], []
        await collect(m, merr, mfail)
        mreport = {}
        await m.goto(URL)
        await m.wait_for_timeout(900)
        mreport["start"] = await check_overflow(m)
        await shot(m, "live-two-mobile-01-start.png")
        await m.click('.mode-card[data-mode-card="requester"] .btn')
        await m.wait_for_timeout(500)
        mreport["send"] = await check_overflow(m)
        await shot(m, "live-two-mobile-02-send.png")
        await m.click('#preset-grid .preset[data-preset="policy"]')
        await m.wait_for_timeout(500)
        mreport["review"] = await check_overflow(m)
        await shot(m, "live-two-mobile-03-review.png")
        await m.click("#btn-issue")
        await m.wait_for_timeout(400)
        mreport["invite"] = await check_overflow(m)
        await shot(m, "live-two-mobile-04-invite.png")
        await m.click("#btn-preview-responder-2")
        await m.wait_for_timeout(700)
        mreport["opening"] = await check_overflow(m)
        await shot(m, "live-two-mobile-05-opening.png")
        await m.goto(URL + "#/reply")
        await m.wait_for_timeout(700)
        mreport["reply"] = await check_overflow(m)
        await shot(m, "live-two-mobile-06-reply.png")
        await m.goto(URL + "#/inbox")
        await m.wait_for_timeout(800)
        mreport["inbox"] = await check_overflow(m)
        await shot(m, "live-two-mobile-07-inbox.png")
        await m.locator("#inbox-list .rcard details.doc-box").first.click()
        await m.wait_for_timeout(300)
        mreport["inbox_open"] = await check_overflow(m)
        await shot(m, "live-two-mobile-08-inbox-open.png")
        await m.goto(URL + "#/panel")
        await m.wait_for_timeout(700)
        mreport["panel"] = await check_overflow(m)
        await shot(m, "live-two-mobile-09-panel.png")

        await browser.close()

    report["console_errors"] = errors
    report["request_failed"] = failed
    report["mobile"] = mreport
    report["mobile_console_errors"] = merr
    report["mobile_request_failed"] = mfail
    print(json.dumps(report, ensure_ascii=False, indent=2))

asyncio.run(main())
