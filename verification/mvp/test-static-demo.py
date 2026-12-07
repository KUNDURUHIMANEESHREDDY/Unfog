"""Verify the generated static bundle on a real loopback HTTP origin in Edge."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import json, os, sys, time

site = Path(sys.argv[1]).resolve()
assert {p.relative_to(site).as_posix() for p in site.rglob("*") if p.is_file()} == {"index.html","app.js","engine.js","modules/briefcompiler.js"}
class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(site)))
thread = Thread(target=server.serve_forever, daemon=True)
thread.start()
origin = f"http://127.0.0.1:{server.server_port}"
edge = Path(os.environ.get("ProgramFiles(x86)",r"C:\Program Files (x86)")) / "Microsoft/Edge/Application/msedge.exe"
checks = []
# Poll via direct CDP evaluation instead of wait_for_function's page-side eval.
# Keep the restrictive CSP in place and preserve the exact assertions.
def wait_for_predicate(page, expression, timeout=5):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if page.evaluate(expression):
            return
        time.sleep(0.05)
    raise AssertionError('Timed out: ' + expression)

try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=str(edge),headless=True)
        ctx = b.new_context(viewport={"width":1440,"height":1000},permissions=["clipboard-read","clipboard-write"],accept_downloads=True)
        pg = ctx.new_page()
        requests,errors,violations = [],[],[]
        pg.on("request",lambda req: requests.append({"url":req.url,"method":req.method}))
        pg.on("pageerror",lambda e: errors.append(str(e)))
        pg.on("dialog",lambda d:d.accept())
        pg.add_init_script("window.__violations=[];document.addEventListener('securitypolicyviolation',e=>window.__violations.push(e.violatedDirective));")
        pg.goto(origin,wait_until="load")
        assert pg.locator("#publicDemoNotice").is_visible()
        assert pg.locator("#mode option").count()==1
        assert pg.locator("#mode").input_value()=="rules"
        assert pg.evaluate("localStorage.getItem('unfog.workspace.v1')") is None
        checks.append("no-login initial page and session-only default")
        pg.click("#example")
        source=pg.locator("#request").input_value()
        pg.click("#analyze")
        assert pg.locator("#confirmedCount").inner_text()=="2"
        assert pg.evaluate("result.source") == source
        assert "no model used" in pg.locator("#modeStatus").inner_text()
        assert pg.evaluate("result.confirmed.length>0 && result.unclear.length>0 && result.missing.length>0")
        checks.append("example analysis, three decision classes, exact original source")
        pg.click("#tab-questions")
        assert "deadline" in pg.locator("#questions").inner_text().lower()
        pg.click("#tab-deliverables")
        assert pg.locator("#check-0").is_visible()
        pg.check("#check-0")
        checks.append("questions and editable checklist")
        pg.click("#tab-brief")
        draft=pg.locator("#draft").input_value()+"\nReviewed in static MVP test."
        pg.fill("#draft",draft)
        pg.click("#copyDraft")
        wait_for_predicate(pg, "document.getElementById('toast').textContent==='Copied to clipboard'")
        actual=pg.evaluate("navigator.clipboard.readText()")
        assert actual.replace("\r\n","\n")==draft.replace("\r\n","\n")
        with pg.expect_download() as d: pg.click("#download")
        assert d.value.suggested_filename=="unfog-brief.md"
        assert Path(d.value.path()).read_text(encoding="utf-8").replace("\r\n","\n")==draft.replace("\r\n","\n")
        checks.append("actual clipboard and Markdown export match edited draft")
        pg.fill("#answer","Budget is INR 10000.")
        pg.click("#revalidate")
        assert "Budget is INR 10000." in pg.evaluate("result.source")
        checks.append("client clarification and reanalysis")
        pg.evaluate("(()=>{const m=document.getElementById('mode');m.add(new Option('injected','qwen'));m.value='qwen';})()")
        pg.fill("#request","Build a website. <img src=x onerror=alert(1)>")
        pg.click("#analyze")
        assert pg.locator("#mode").input_value()=="rules"
        assert pg.evaluate("result.extractionMode")== "rules"
        assert pg.locator("#source img").count()==0
        checks.append("injected mode cannot invoke AI; untrusted markup stays text")
        pg.set_viewport_size({"width":390,"height":844})
        assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth")
        checks.append("mobile overflow check")
        assert not errors,errors
        violations=pg.evaluate("window.__violations")
        assert not violations,violations
        assert all(q["method"]=="GET" and q["url"].startswith(origin+"/") for q in requests),requests
        assert not any("/api/analyze" in q["url"] for q in requests)
        checks.append("no external requests, no model API, no CSP violations or JS errors")
        assert pg.evaluate("fetch('/api/analyze',{method:'POST',body:'{}'}).then(()=>false,()=>true)")
        wait_for_predicate(pg, "window.__violations.includes('connect-src')")
        checks.append("CSP blocks explicit network fetch")
        report={"scope":"static demo, real Edge loopback origin, not public HTTPS or live AI","passed":len(checks),"checks":checks,"observed_requests":len(requests),"page_errors":errors,"intentional_csp_probe":True}
        b.close()
        print(json.dumps(report,indent=2))
finally:
    server.shutdown()
    server.server_close()
