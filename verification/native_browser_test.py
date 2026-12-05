"""Run from an extracted frozen Unfog directory. No mocked storage/model/clipboard.
Requires Python Playwright and installed Edge/Chromium, Node, and local Ollama.
Uses an isolated browser context and a local server, without changing browser policy.
"""
import json, os, sys, time, subprocess, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent
PORT=18086
URL=f'http://127.0.0.1:{PORT}/'
report={'native_storage':'not run','live_browser_qwen':'not run','clipboard':'not run','errors':[]}
server=None
try:
    # Do not attach to a pre-existing process on this port.
    try:
        urllib.request.urlopen(URL,timeout=1)
    except OSError: pass
    else: raise RuntimeError('Verification port already in use; stop the other server first')
    server=subprocess.Popen(['node','server.js'],cwd=ROOT,env={**os.environ,'UNFOG_PORT':str(PORT)},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    for i in range(40):
        if server.poll() is not None: raise RuntimeError('Unfog server exited')
        try:
            if urllib.request.urlopen(URL,timeout=1).status==200: break
        except OSError: time.sleep(.25)
    else: raise RuntimeError('Unfog server not reachable')
    with sync_playwright() as p:
        edge=Path(os.environ.get('PROGRAMFILES(X86)',r'C:\Program Files (x86)'))/'Microsoft/Edge/Application/msedge.exe'
        opts={'executable_path':os.environ['UNFOG_BROWSER']} if 'UNFOG_BROWSER' in os.environ else ({'executable_path':str(edge)} if edge.is_file() else {})
        browser=p.chromium.launch(**opts)
        ctx=browser.new_context(viewport={'width':1440,'height':900},reduced_motion='reduce')
        pg=ctx.new_page();pg.set_default_timeout(10000);pg.on('dialog',lambda d:d.accept())
        try:
            pg.goto(URL,timeout=15000)
            assert pg.evaluate('localStorage.length')==0
            pg.fill('#projectName','Native storage audit');pg.locator('#projectName').press('Tab');pg.click('#example');pg.click('#analyze');pg.click('#tab-brief');draft=pg.locator('#draft').input_value()+'\nNative test revision';pg.fill('#draft',draft)
            assert pg.evaluate('localStorage.length')==0
            pg.check('#persistWorkspace');pg.wait_for_function("localStorage.getItem('unfog.workspace.v1')!==null")
            pg.reload();assert pg.locator('#persistWorkspace').is_checked();assert pg.locator('#draft').input_value()==draft
            # A second document on the same origin reads native stored data on load.
            other=ctx.new_page();other.goto(URL);assert other.locator('#draft').input_value()==draft;other.close()
            pg.uncheck('#persistWorkspace');assert pg.evaluate('localStorage.length')==0;pg.reload();assert pg.locator('#request').input_value()==''
            report['native_storage']='passed: consent, reload, second-tab initial load, opt-out deletion'
            pg.select_option('#mode','qwen');pg.fill('#request','Build a repair intake form. Record the serial number and fault description.');pg.click('#analyze');pg.wait_for_function("!document.getElementById('analyze').disabled",timeout=200000)
            assert 'Qwen clause classification · qwen' in pg.locator('#modeStatus').inner_text(),pg.locator('#modeStatus').inner_text()
            assert 'repair intake form' in pg.locator('#evidence').inner_text();pg.click('#tab-brief');assert 'Qwen source-clause candidates' in pg.locator('#draft').input_value();report['live_browser_qwen']='passed: actual browser/server/Ollama route, no fallback'
            ctx.grant_permissions(['clipboard-read','clipboard-write'],origin=URL.rstrip('/'));draft=pg.locator('#draft').input_value()+'\nNative clipboard audit';pg.fill('#draft',draft);pg.click('#copyDraft');pg.wait_for_function('(expected)=>navigator.clipboard.readText().then(t=>t===expected)',arg=draft,timeout=10000);report['clipboard']='passed: exact native clipboard payload'
        finally: browser.close()
except Exception as e:
    report['errors'].append(str(e))
finally:
    if server:
        server.terminate()
        try: server.wait(timeout=5)
        except subprocess.TimeoutExpired: server.kill();server.wait()
    path=ROOT/'native-browser-verification.json';path.write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
sys.exit(1 if report['errors'] else 0)
