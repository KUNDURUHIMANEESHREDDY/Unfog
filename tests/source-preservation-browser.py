"""Native browser test, synthetic evidence only; no independent acceptance."""
import json,os,socket,subprocess,time,urllib.request,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
url=f'http://127.0.0.1:{port}'
server=subprocess.Popen(['node','server.js'],cwd=root,env={**os.environ,'UNFOG_PORT':str(port)},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
def paste(pg,id,text,select_all=True):
 pg.locator('#'+id).evaluate('''(el,args)=>{el.focus();if(args.all)el.select();const dt=new DataTransfer();dt.setData("text/plain",args.text);const ev=new ClipboardEvent("paste",{clipboardData:dt,bubbles:true,cancelable:true});if(el.dispatchEvent(ev)){const a=el.selectionStart,b=el.selectionEnd;el.setRangeText(args.text,a,b,"end");el.dispatchEvent(new InputEvent("input",{bubbles:true,inputType:"insertFromPaste"}));}}''',{'text':text,'all':select_all})
def analyze(pg,source,selector='#analyze'):
 with pg.expect_response(lambda r:r.url.endswith('/api/analyze'),timeout=90000) as event:pg.click(selector)
 response=event.value;data=response.json();assert response.ok and data['mode']=='qwen',data.get('error')
 pg.wait_for_function("!document.getElementById('analyze').disabled")
 assert response.request.post_data_json['source']==source,'API input changed'
 r=data['result'];assert r['source']==source,'API source changed'
 # JavaScript offsets are UTF-16, not Python code point offsets.
 for x in r['records']:
  if x['span'] is not None:
   a,b=x['span'];assert source.encode('utf-16-le')[2*a:2*b].decode('utf-16-le')==x['evidence'],x
 assert pg.locator('#source').text_content()==source,'Rendered source changed'
 return r
try:
 for _ in range(50):
  try:urllib.request.urlopen(url,timeout=1);break
  except OSError:time.sleep(.2)
 with sync_playwright() as p:
  edge=Path(os.environ.get('PROGRAMFILES(X86)',r'C:\Program Files (x86)'))/'Microsoft/Edge/Application/msedge.exe'
  browser=p.chromium.launch(executable_path=str(edge))
  ctx=browser.new_context(accept_downloads=True);pg=ctx.new_page();errors=[]
  pg.on('dialog',lambda d:d.accept());pg.on('pageerror',lambda e:errors.append(str(e)))
  pg.goto(url);pg.select_option('#mode','qwen')
  source='Sponsor: Create a permit register.\r\nCoordinator: Staff must approve maintenance requests.\r\nDeveloper: I suggest a public directory.'
  paste(pg,'request',source)
  r=analyze(pg,source)
  print('PASS original CRLF paste and API evidence',flush=True)
  assert any(x['evidence']=='Staff must approve maintenance requests.' and x['status']=='confirmed' for x in r['records'])
  # Same normalized view, different actual source: replacing CRLF with LF must update the exact snapshot.
  lf=source.replace('\r\n','\n')
  paste(pg,'request',lf)
  analyze(pg,lf)
  print('PASS replacement by visually identical LF source',flush=True)
  # File import is byte-preserving for valid UTF-8, including mixed endings and supplementary characters.
  mixed='Sponsor: Create an inspection workspace.\r\nCoordinator: Staff must approve inspection requests.\nDeveloper: I suggest a public directory.\rPrivacy officer: Only assigned inspectors may view confidential records.\r\nEngineer: Background \U0001f680.'
  with tempfile.TemporaryDirectory(prefix='unfog-source-test-') as folder:
   f=Path(folder)/'brief.txt';f.write_bytes(mixed.encode('utf-8'))
   pg.locator('#sourceFile').set_input_files(str(f))
   pg.wait_for_function("(s)=>document.getElementById('request').value===s",arg=mixed.replace('\r\n','\n').replace('\r','\n'))
   rr=analyze(pg,mixed)
   assert any(x['evidence']=='Staff must approve inspection requests.' and x['status']=='confirmed' for x in rr['records'])
   for x in rr['confirmed']:
    pg.get_by_role('button',name='View source for '+x['id'],exact=True).click()
    assert pg.locator('#source mark').text_content()==x['evidence']
   print('PASS mixed line endings, UTF-8 import and UTF-16 highlighting',flush=True)
   # Reject malformed UTF-8 and preserve prior source.
   bad=Path(folder)/'bad.txt';bad.write_bytes(b'\xff\xfe\xfa')
   pg.locator('#sourceFile').set_input_files(str(bad))
   pg.wait_for_function("document.getElementById('error').textContent.includes('Import rejected')")
   assert pg.locator('#request').input_value()==mixed.replace('\r\n','\n').replace('\r','\n')
   print('PASS invalid UTF-8 rejected without mutation',flush=True)
  # Native editing changes only the selected part, without altering original line boundaries.
  pg.locator('#request').evaluate('el=>{let i=el.value.indexOf("inspection workspace");el.focus();el.setSelectionRange(i,i+"inspection workspace".length)}')
  pg.keyboard.insert_text('inspection tracker')
  edited=mixed.replace('inspection workspace','inspection tracker')
  analyze(pg,edited)
  print('PASS native selected edit preserves untouched line endings',flush=True)
  # Append a raw mixed-ending clarification to exact prior source.
  clarification='The budget is INR 23000.\r\nDelivery date is 2027-12-15.'
  paste(pg,'answer',clarification)
  combined=edited+'\n\nClient clarification:\n'+clarification
  rr=analyze(pg,combined,'#revalidate')
  assert any(x['field']=='Budget' and x['status']=='confirmed' and '23000' in x['evidence'] for x in rr['records'])
  pg.click('#tab-brief')
  draft=pg.locator('#draft').input_value()
  with pg.expect_download() as dl:pg.click('#download')
  assert Path(dl.value.path()).read_bytes().decode('utf-8')==draft
  print('PASS clarification append and Markdown export',flush=True)
  # Exact request/result restored from consented workspace storage, not normalized display.
  pg.locator('#persistWorkspace').check()
  pg.wait_for_function("(s)=>{const d=JSON.parse(localStorage.getItem('unfog.workspace.v1')||'null');return d?.projects.find(p=>p.id===d.activeProjectId)?.request===s}",arg=combined)
  pg.reload()
  pg.wait_for_function("document.getElementById('mode').value==='qwen'")
  assert pg.locator('#source').text_content()==combined
  analyze(pg,combined)
  print('PASS consented storage/reload preserves exact source',flush=True)
  pg.click('#newProject');pg.select_option('#mode','qwen')
  assert pg.locator('#request').input_value()==''
  other='Sponsor: Create a second register.\r\nCoordinator: Staff must record stock counts.'
  paste(pg,'request',other);analyze(pg,other)
  pg.locator('#projectTabs button').first.click()
  analyze(pg,combined)
  print('PASS project isolation and switch restoration',flush=True)
  pg.click('#reset');assert pg.locator('#request').input_value()==''
  replacement='Sponsor: Create a new register.\nCoordinator: Staff must record service outcomes.'
  paste(pg,'request',replacement);analyze(pg,replacement)
  print('PASS reset clears original-source state',flush=True)
  # Repeated visual line breaks: deletion position, not a common-prefix guess, determines which raw break survives.
  repeated='Sponsor: Create a permit register.\r\n\nCoordinator: Staff must record permit outcomes.'
  paste(pg,'request',repeated)
  pg.locator('#request').evaluate('el=>{el.focus();const i=el.value.indexOf("\\n")+1;el.setSelectionRange(i,i)}')
  pg.keyboard.press('Backspace')
  analyze(pg,repeated.replace('\r\n','',1))
  print('PASS repeated-line-break deletion preserves the other break',flush=True)
  fixture=json.loads((root/'tests/fixtures/source-preservation-crlf.json').read_bytes())
  matched=0
  with tempfile.TemporaryDirectory(prefix='unfog-original-crlf-') as folder:
   for c in fixture['cases']:
    import hashlib
    assert hashlib.sha256(c['source'].encode('utf-8')).hexdigest()==c['sourceSha256']
    f=Path(folder)/'original.txt';f.write_bytes(c['source'].encode('utf-8'))
    pg.locator('#sourceFile').set_input_files(str(f))
    pg.wait_for_function("(s)=>document.getElementById('request').value===s",arg=c['source'].replace('\r\n','\n'))
    result=analyze(pg,c['source'])
    actual={(r['field'],r['status'],tuple(r['span']),r['evidence']) for r in result['records'] if r['status']!='missing'}
    expected={(r['field'],r['status'],tuple(r['span']),r['evidence']) for r in c['records']}
    assert actual==expected,(c['id'],actual-expected,expected-actual)
    assert not any(r['span'][0]<f['span'][1] and f['span'][0]<r['span'][1] for r in result['confirmed'] for f in c['forbidden'])
    matched+=len(expected)
    pg.click('#tab-brief')
    with pg.expect_download() as dl:pg.click('#download')
    assert Path(dl.value.path()).read_bytes().decode('utf-8')==pg.locator('#draft').input_value()
  assert matched==10
  print('PASS original two CRLF fixtures: 2/2 exact input, 10/10 exact records, zero forbidden confirmations, 2/2 draft exports',flush=True)
  # Offline review-only fallback must not overwrite original source or confirm scope.
  pg.route('**/api/analyze',lambda route:route.abort())
  fallback='Sponsor: Create a register.\r\nDeveloper: I propose a public map.'
  paste(pg,'request',fallback)
  pg.click('#analyze')
  pg.wait_for_function("document.getElementById('modeStatus').textContent.includes('Fallback: review only')")
  assert pg.locator('#source').text_content()==fallback
  assert pg.locator('#confirmedCount').inner_text()=='0'
  pg.unroute('**/api/analyze')
  print('PASS CRLF review-only fallback preserves exact source and zero confirmations',flush=True)
  # The offline rules path uses the same original source without a model request.
  pg.select_option('#mode','rules')
  pg.click('#analyze')
  assert pg.locator('#source').text_content()==fallback
  print('PASS CRLF offline rules path preserves exact source',flush=True)
  assert not errors,errors
  print('PASS source preservation suite (synthetic development fixtures; no independent acceptance)',flush=True)
  browser.close()
finally:server.terminate();server.wait(timeout=10)
