"""Run the actual viewer in an offline, touch-enabled Chromium session."""
import unittest
from pathlib import Path

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sync_playwright = None

ROOT = Path(__file__).resolve().parents[1]
URL = 'https://test.invalid/'


@unittest.skipUnless(sync_playwright, "Browser tests need Playwright")
class TourPicker(unittest.TestCase):
    def setUp(self):
        runtime = sync_playwright().start()
        self.addCleanup(runtime.stop)
        browser = runtime.chromium.launch(headless=True, args=['--enable-unsafe-swiftshader', '--mute-audio'])
        self.addCleanup(browser.close)
        self.page = browser.new_page(viewport={'width': 900, 'height': 510}, has_touch=True)
        self.page.set_default_timeout(15000)
        self.page.route("**/*", self.serve)

    def serve(self, route):
        url = route.request.url
        path = ROOT / (url[len(URL):].split('?')[0] or 'index.html')
        if url.startswith(URL) and path.resolve().is_relative_to(ROOT) and path.is_file():
            route.fulfill(path=str(path))
        else:
            route.abort()

    def load(self, query):
        self.page.goto(URL + query)
        self.page.wait_for_function("!!window.Roundtrip")
        self.page.evaluate("Roundtrip.CFG.orbitDwell = 3600")

    def test_menu_and_keyboard(self):
        p = self.page
        self.load('?touchSearch=1')
        p.wait_for_function("Roundtrip.menu.isOpen()")
        p.locator('#rt-mi-search').tap()
        self.assertFalse(p.locator('input:focus').count())
        p.get_by_text('Countries', exact=True).tap()
        for title in ['Italy', 'Japan']:
            p.get_by_text(title, exact=True).tap()
        p.get_by_text('Save tour', exact=True).tap()
        p.get_by_text('Saved', exact=True).first.tap()
        p.get_by_text('Italy + Japan', exact=True).tap()
        self.assertEqual(p.evaluate("Roundtrip.deck.active.names"), ['Italy', 'Japan'])
        p.evaluate("Roundtrip.tours.open()")
        p.locator('#rt-tours .type').tap()
        self.assertTrue(p.locator('#rt-search input:focus').count())
        self.assertFalse(p.evaluate('Roundtrip.tours.isOpen()'))
        p.evaluate("Roundtrip.search.close();Roundtrip.tours.open()")
        p.get_by_text('All cameras', exact=True).tap()
        self.assertIsNone(p.evaluate('Roundtrip.deck.active'))

    def test_sunset_gap_and_window(self):
        self.load('?tours=1')
        p = self.page
        p.evaluate("""() => {
          const r = Roundtrip;
          const sample = r.state.cams.find(c => c.sunset_view?.early_minutes === 34);
          r.state.rejects = new Set(r.state.cams.filter(c => c !== sample).map(c=>c.video_id || c.url || c.name));
          r.setTime('2026-12-18T08:10:00Z');
          r.playTour({kind:'sunset'});
        }""")
        self.assertEqual(p.evaluate("Roundtrip.state.phase"), 'orbit')
        self.assertTrue(p.locator('#rt-tour-status.waiting').is_visible())
        p.evaluate("""() => {
          const r = Roundtrip, event = r.deck.solar(r.now(),false).next;
          r.setTime(new Date(event.at).toISOString());
          r.CFG.orbitDwell = 0;
        }""")
        p.wait_for_function("Roundtrip.state.phase==='depart'")
        self.assertEqual(p.evaluate("Roundtrip.state.cam.sunset_view.early_minutes"), 34)

    def test_classic_mode_is_unchanged(self):
        self.load('?tours=0')
        self.assertTrue(self.page.evaluate(
            "!Roundtrip.tours && !Roundtrip.parts().atmo && !Roundtrip.flightStats().enabled"))

    def test_regional_handoff_and_skip_during_climb(self):
        self.load('?tours=1')
        p = self.page
        p.wait_for_function('!!Roundtrip.state.displayed')
        p.evaluate("""() => {
          const r = window.r = Roundtrip;
          Object.assign(r.CFG,{depart:.18,retreat:1.8,settle:.01,reveal:.02,adGrace:0,dwell:600});
          const find = id => r.state.cams.find(c=>c.video_id===id);
          window.a=find('UQi7qfK-r5c');
          window.b=find('Sb6v9lXIDjc');
          window.c=find('SGLQsmQ-smY');
          r.playSet([a,b],'Hawaii');
        }""")
        p.wait_for_function("r.state.phase==='live' && r.state.cam===a")
        self.assertEqual(p.evaluate("r.state.journey.mode"), 'classic')  # offline tiles
        p.evaluate("r.CFG.dwell=0")
        p.wait_for_function("r.state.regionalTarget===b")
        p.evaluate("r.CFG.dwell=600")
        p.wait_for_function("r.state.phase==='live' && r.state.cam===b")
        self.assertLess(p.evaluate("r.state.from.r"), 1.05)
        self.assertEqual(p.locator("#live iframe").count(), 1)
        p.evaluate("r.requestDive(a)")
        p.wait_for_function("r.state.regionalTarget===a")
        p.evaluate("r.clearSet(true);r.requestDive(c)")
        p.wait_for_function("r.state.phase==='live' && r.state.cam===c")
        self.assertEqual(p.evaluate("r.state.from.r"), 2.7)
        self.assertFalse(p.evaluate("!!r.state.regionalTarget"))
        self.assertEqual(p.locator("#live iframe").count(), 1)
        self.assertEqual(p.locator('#approach').evaluate("el=>el.style.opacity"), '0')

    def test_flight_opt_out_preserves_tours(self):
        self.load('?tours=1&flights=0')
        p = self.page
        p.wait_for_function('!!Roundtrip.state.displayed')
        p.evaluate('Roundtrip.beginDive(Roundtrip.state.cams[0])')
        self.assertTrue(p.evaluate('!!Roundtrip.tours && !Roundtrip.state.journey.mode'))
        self.assertEqual(p.evaluate('Roundtrip.parts().detail.length'), 4)
