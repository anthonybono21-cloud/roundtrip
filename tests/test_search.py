"""Search panel interaction tests. Run with Playwright and headless Chromium."""
import unittest
from pathlib import Path

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sync_playwright = None

ROOT = Path(__file__).resolve().parents[1]


@unittest.skipUnless(sync_playwright, "Browser tests need Playwright")
class SearchPanel(unittest.TestCase):
    def setUp(self):
        runtime = sync_playwright().start()
        self.addCleanup(runtime.stop)
        browser = runtime.chromium.launch(headless=True)
        self.addCleanup(browser.close)
        self.page = browser.new_page(viewport={"width": 1360, "height": 780}, has_touch=True)
        self.page.set_default_timeout(3000)
        css = (ROOT / "index.html").read_text(encoding="utf-8").split("<style>")[1].split("</style>")[0]
        self.page.route("https://test.invalid/**", lambda route: route.fulfill(
            content_type="text/html", body=f"<style>{css}</style><body></body>"))

    def load(self, query=""):
        page = self.page
        page.goto("https://test.invalid/" + query)
        # A software keyboard reduces the visual viewport without changing vh.
        page.evaluate("""() => {
            const view = Object.assign(new EventTarget(), {height: innerHeight, offsetTop: 0});
            Object.defineProperty(window, 'visualViewport', {value: view});
            window.resizeView = height => {
                view.height = height;
                view.dispatchEvent(new Event('resize'));
            };
        }""")
        page.add_script_tag(path=str(ROOT / "search.js"))
        page.evaluate("""() => {
            const cams = Array.from({length: 61}, (_, i) =>
                ({name: 'Beach ' + i, tags: ['beach', 'ocean'], country: 'Italy'}));
            RoundtripSearch.init({cams, onPick: c => window.picked = c.name});
            RoundtripSearch.open('');
        }""")

    def test_touch_browse_then_type(self):
        page = self.page
        self.load("?touchSearch=1")
        self.load()  # The same display should remember the preference.
        self.assertFalse(page.locator("input:focus").count())
        page.get_by_role("button", name="beach", exact=True).tap()
        self.assertFalse(page.locator("input:focus").count())
        self.assertEqual(page.locator(".row").count(), 61)
        page.locator(".clear").tap()
        page.locator("input").tap()
        page.evaluate("resizeView(414)")
        page.locator("input").fill("beach")
        results = page.locator(".list")
        results.evaluate("l => l.scrollTop = 650")
        first = """l => [...l.children].find(r =>
            r.getBoundingClientRect().bottom > l.getBoundingClientRect().top + 1).innerText.split('\\n')[0]"""
        before = results.evaluate(first)
        page.get_by_text("Hide keyboard").tap()
        page.evaluate("resizeView(innerHeight)")
        self.assertEqual(results.evaluate(first), before)
        self.assertEqual(page.locator("input").input_value(), "beach")
        page.locator("input").tap()
        page.evaluate("resizeView(414)")
        results.evaluate("l => l.scrollTop = l.scrollHeight")
        last = page.locator(".row").last
        self.assertLess(last.evaluate("r => r.getBoundingClientRect().bottom"), 350)
        name = last.locator(".n").inner_text()
        last.tap()
        self.assertEqual(page.evaluate("picked"), name)
        self.assertFalse(page.evaluate("RoundtripSearch.isOpen()"))

    def test_keyboard_default_and_opt_out(self):
        page = self.page
        for query in ["", "?touchSearch=1", "?touchSearch=0"]:
            self.load(query)
            if query.endswith("1"):
                continue
            self.assertEqual(page.locator("input:focus").count(), 1)
            page.keyboard.type("beach")
            page.keyboard.press("ArrowDown")
            name = page.locator(".row").nth(1).locator(".n").inner_text()
            page.keyboard.press("Enter")
            self.assertEqual(page.evaluate("picked"), name)


if __name__ == "__main__":
    unittest.main()
