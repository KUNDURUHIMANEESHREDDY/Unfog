import os,json,subprocess,hashlib,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
# Explicitly synthetic automation fixture. These reviewer IDs represent software test roles, never humans.
fixtures=[
 [('Deliverable','confirmed','Create a permit register.'),('Operational constraint','confirmed','We need the existing permit desk to remain operational while we transfer records into the new tool.'),('Features','confirmed','Staff must approve maintenance requests.'),('Scope uncertainty','unclear','I suggest a public directory.'),('Budget','confirmed','The budget is INR 10000.')],
 [('Deliverable','confirmed','Create an inspection workspace.'),('Objective','confirmed','Our objective is to simplify the inspection process.'),('Features','confirmed','Only assigned inspectors may view confidential inspection records.'),('Scope uncertainty','unclear','If funding is approved, the system must enable public maps.'),('Deadline','confirmed','Delivery date is 2027-12-15.')]
]
names=['permit-test','inspection-test']
speakers=['Sponsor','Coordinator','Privacy officer','Developer','Sponsor']
manifest={'cases':[{'id':name,'source':'\r\n'.join(s+': '+r[2] for s,r in zip(speakers,records)),'provenance':'SYNTHETIC UI test only; not human evidence','family':name,'split':'acceptance','permissionCleared':True,'independentlyAuthored':True} for name,records in zip(names,fixtures)]}
# Declarations are test doubles required by historical intake API; no production eligibility asserted.
helper="""
const fs=require('node:fs'),{prepare,adjudicatorPacket,assemble}=require('./verification/v020/review-intake.cjs');
const [mode,...args]=process.argv.slice(1),read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const docs=args.map(read);const opts={min:1};
const result=mode==='prepare'?prepare(...docs,opts):mode==='adjudicate'?adjudicatorPacket(...docs,opts):assemble(...docs,opts);
process.stdout.write(JSON.stringify(result));
"""
def write(f,x):f.write_text(json.dumps(x,indent=2),encoding='utf-8')
def invoke(mode,*files):return json.loads(subprocess.check_output(['node','-e',helper,mode,*map(str,files)],cwd=root))
with tempfile.TemporaryDirectory(prefix='Unfog-test-only-') as tmp,sync_playwright() as p:
 tmp=Path(tmp); m=tmp/'manifest.json';write(m,manifest)
 blank=tmp/'blank.json';write(blank,invoke('prepare',m))
 edge=Path(os.environ.get('PROGRAMFILES(X86',r'C:\Program Files (x86)'))/'Microsoft/Edge/Application/msedge.exe'
 if not edge.exists():edge=Path(r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe')
 browser=p.chromium.launch(executable_path=str(edge),headless=True)
 external=[];errors=[];exports=[]
 def review(file,reviewer,third=False):
  ctx=browser.new_context(accept_downloads=True);page=ctx.new_page()
  page.on('request',lambda r:external.append(r.url) if r.url.startswith(('http:','https:')) else None)
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto((root/'verification/v030/reviewer.html').as_uri())
  page.locator('#file').set_input_files(str(file))
  page.locator('#workspace').wait_for(state='visible')
  page.locator('#reviewer').fill(reviewer)
  page.locator('#export').click();assert 'Incomplete' in page.locator('#notice').inner_text()
  for i,records in enumerate(fixtures):
   if i:page.locator('#next').click()
   assert page.locator('#comparison').is_visible()==third
   if third:assert 'records' in page.locator('#reviewA').inner_text()
   for field,status,e in records:
    page.locator('#status').select_option(status)
    page.locator('#field').select_option(field)
    page.locator('#source').evaluate('(el,e)=>{const i=el.value.indexOf(e); if(i<0)throw Error("selection");el.focus();el.setSelectionRange(i,i+e.length)}',e)
    page.locator('#add').click()
    assert e in page.locator('#annotations').inner_text()
    if status=='unclear':
     page.locator('#status').select_option('forbidden')
     page.locator('#forbiddenReason').fill('Test-only unresolved proposal')
     page.locator('#source').evaluate('(el,e)=>{const i=el.value.indexOf(e);el.focus();el.setSelectionRange(i,i+e.length)}',e)
     page.locator('#add').click()
     assert 'Test-only unresolved proposal' in page.locator('#annotations').inner_text()
   if third:page.locator('#reason').fill('Automated test fixture resolution, not human adjudication')
   page.locator('#affirm').check();page.locator('#complete').click()
   assert f'{i+1} complete' in page.locator('#progress').inner_text()
  with page.expect_download() as dl:page.locator('#export').click()
  dest=tmp/(reviewer+'.json');dl.value.save_as(str(dest))
  doc=json.loads(dest.read_text(encoding='utf-8'))
  for c,src in zip(doc['cases'],manifest['cases']):
   assert c['completed'] and c['source']==src['source'] and len(c['records'])==5 and len(c['forbidden'])==1
   for r in c['records']+c['forbidden']:assert c['source'][r['span'][0]:r['span'][1]]==r['evidence']
  ctx.close();exports.append(dest);return dest
 A=review(blank,'automation-a');B=review(blank,'automation-b')
 adj=tmp/'adjudication.json';write(adj,invoke('adjudicate',m,A,B))
 C=review(adj,'automation-c',True)
 gold=invoke('assemble',m,A,B,C);assert len(gold['cases'])==2
 assert not external and not errors,(external,errors)
 browser.close()
 gold_file=tmp/'synthetic-ui-gold.json';write(gold_file,gold)
 bundle={'manifest':manifest,'reviewA':json.loads(A.read_bytes()),'reviewB':json.loads(B.read_bytes()),'adjudicated':json.loads(C.read_bytes())}
 raw=json.dumps(bundle).encode(); b=tmp/'test-only-bundle.json';b.write_bytes(raw)
 h=hashlib.sha256(raw).hexdigest()
 cli=subprocess.run(['node','verification/v031/run-default-acceptance.cjs',str(b),h,str(tmp/'must-not-exist')],capture_output=True,text=True,cwd=root)
 assert cli.returncode==2 and '100' in cli.stderr and not (tmp/'must-not-exist').exists()
 cli2=subprocess.run(['node','verification/v031/run-default-acceptance.cjs',str(b),'0'*64,str(tmp/'must-not-exist')],capture_output=True,text=True,cwd=root)
 assert cli2.returncode==2 and 'hash mismatch' in cli2.stderr and not (tmp/'must-not-exist').exists()
 live=subprocess.check_output(['node','-e',"const fs=require('node:fs');require('./verification/v031/run-default-acceptance.cjs').evaluate(JSON.parse(fs.readFileSync(process.argv[1],'utf8'))).then(r=>console.log(JSON.stringify({metrics:r.metrics,acceptanceAdmitted:r.acceptanceAdmitted}))).catch(e=>{console.error(e);process.exitCode=1;})",str(gold_file)],cwd=root,text=True,encoding='utf-8')
 result=json.loads(live);metrics=result['metrics']
 assert result['acceptanceAdmitted'] is False and metrics['structuralGate'] is False
 assert metrics['counts']['confirmed']['tp']==8 and metrics['counts']['unclear']['tp']==2
 assert all(metrics['counts'][k][f]==0 for k in ('confirmed','unclear') for f in ('fp','fn')) and not metrics['errors'] and not metrics['forbidden']
 print('PASS real default runtime on two test-only briefs: 10/10 exact, zero forbidden, no acceptance',flush=True)
 print('PASS reviewer direct file Edge: 3 roles, 6 case reviews, 30 annotations, 6 forbidden spans, 3 exports, no HTTP or JS errors; assembly and two CLI rejections',flush=True)
 print('SYNTHETIC TEST ONLY; independent briefs 0; acceptance not admitted',flush=True)
