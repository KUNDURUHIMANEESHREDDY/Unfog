import os, json, time, subprocess, urllib.request, socket
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path.cwd()
with socket.socket() as s:
    s.bind(('127.0.0.1',0)); port=s.getsockname()[1]
url=f'http://127.0.0.1:{port}'
cases=json.loads((root/'complex-challenges.json').read_text(encoding='utf-8-sig'))
server=subprocess.Popen(['node','server.js'],env={**os.environ,'UNFOG_PORT':str(port)},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
reports=[]
try:
    for _ in range(40):
        try:
            urllib.request.urlopen(url,timeout=1); break
        except OSError: time.sleep(.25)
    with sync_playwright() as p:
        edge=Path(os.environ.get('PROGRAMFILES(X86)',r'C:\Program Files (x86)'))/'Microsoft/Edge/Application/msedge.exe'
        browser=p.chromium.launch(executable_path=str(edge))
        for name,source,required,forbidden in cases:
            ctx=browser.new_context(accept_downloads=True)
            pg=ctx.new_page()
            try:
                pg.goto(url); pg.select_option('#mode','qwen'); pg.fill('#request',source)
                with pg.expect_response(lambda r:r.url.endswith('/api/analyze'),timeout=90000) as pending:
                    pg.click('#analyze')
                response=pending.value
                data=response.json()
                pg.wait_for_function("!document.getElementById('analyze').disabled",timeout=10000)
                result=data.get('result',{})
                confirmed=result.get('confirmed',[])
                spans=result.get('records',[])
                evidence=' '.join(x['evidence'] for x in confirmed).lower()
                missing=[x for x in required if x.lower() not in evidence]
                violations=[x for x in forbidden if x.lower() in evidence]
                span_ok=all(x.get('span') is None or source[x['span'][0]:x['span'][1]]==x['evidence'] for x in spans)
                pg.click('#tab-brief'); draft=pg.locator('#draft').input_value()
                with pg.expect_download(timeout=10000) as dl: pg.click('#download')
                exported=Path(dl.value.path()).read_text(encoding='utf-8')==draft
                pg.screenshot(path=str(root/(name.replace(' ','-')+'.png')))
                report=dict(case=name,http=response.status,model=data.get('model'),elapsed_ms=data.get('elapsedMs'),confirmed=confirmed,missing=missing,violations=violations,exact_spans=span_ok,export_matches=exported,ui_status=pg.locator('#modeStatus').inner_text(),passed=response.ok and data.get('mode')=='qwen' and not missing and not violations and span_ok and exported)
            except Exception as e: report=dict(case=name,passed=False,error=str(e))
            reports.append(report); print(json.dumps(report,ensure_ascii=True),flush=True); ctx.close()
        browser.close()
finally:
    server.terminate(); server.wait(timeout=10)
    (root/'complex-browser-proof.json').write_text(json.dumps(reports,indent=2))
print('PASSED',sum(r['passed'] for r in reports),'OF',len(cases),flush=True)
raise SystemExit(0 if len(reports)==len(cases) and all(r['passed'] for r in reports) else 1)
