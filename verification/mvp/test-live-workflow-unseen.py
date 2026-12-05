"""Live browser/API/Ollama acceptance smoke test; authored fixtures, not independent gold."""
import os, sys, json, hashlib, subprocess, time, socket, urllib.request, statistics
from pathlib import Path
from contextlib import contextmanager
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[2]
OUT=Path(sys.argv[1]).resolve()
OUT.mkdir(parents=True,exist_ok=False)
FIXTURES=[
  {
    "id": "H01",
    "domain": "Textile workshop",
    "source": "Create a loom reservation portal. Members must view available looms. Consider including a fabric gallery. No public rankings.",
    "expect": [
      [
        "Deliverable",
        "loom reservation portal"
      ],
      [
        "Features",
        "view available looms"
      ]
    ],
    "forbid": [
      "including a fabric gallery",
      "public rankings"
    ],
    "answer": "The budget is INR 36000.",
    "clarify": [
      "Budget",
      "INR 36000"
    ]
  },
  {
    "id": "H02",
    "domain": "Plant nursery",
    "source": "Build a plant labeling application. Staff must capture the species and variety of each plant. Maybe add decorative stickers.",
    "expect": [
      [
        "Deliverable",
        "plant labeling application"
      ],
      [
        "Features",
        "species"
      ],
      [
        "Features",
        "variety"
      ]
    ],
    "forbid": [
      "decorative stickers"
    ],
    "answer": "The deadline is 2027-06-16.",
    "clarify": [
      "Deadline",
      "2027-06-16"
    ]
  },
  {
    "id": "H03",
    "domain": "Language club",
    "source": "Create a language club attendance register. Members can view attendance history. The deadline is 2027-03-01. The deadline was cancelled.",
    "expect": [
      [
        "Deliverable",
        "language club attendance register"
      ],
      [
        "Features",
        "view attendance history"
      ]
    ],
    "forbid": [
      "2027-03-01"
    ],
    "answer": "The client approved a replacement deadline of 2027-07-08.",
    "clarify": [
      "Deadline",
      "2027-07-08"
    ]
  },
  {
    "id": "H04",
    "domain": "Craft materials",
    "source": "Build a craft materials catalog. Staff must record stock counts and export reports. Perhaps offer product suggestions.",
    "expect": [
      [
        "Deliverable",
        "craft materials catalog"
      ],
      [
        "Features",
        "record stock counts"
      ],
      [
        "Features",
        "export reports"
      ]
    ],
    "forbid": [
      "offer product suggestions"
    ],
    "answer": "The budget is INR 22000.",
    "clarify": [
      "Budget",
      "INR 22000"
    ]
  },
  {
    "id": "H05",
    "domain": "Library reading club",
    "source": "Create a reading club calendar. Members can reserve discussion slots. Consider introducing badges later. The client will supply event descriptions.",
    "expect": [
      [
        "Deliverable",
        "reading club calendar"
      ],
      [
        "Features",
        "reserve discussion slots"
      ],
      [
        "Content ownership",
        "client will supply event descriptions"
      ]
    ],
    "forbid": [
      "introducing badges"
    ],
    "answer": "The deadline is 2027-08-22.",
    "clarify": [
      "Deadline",
      "2027-08-22"
    ]
  },
  {
    "id": "H06",
    "domain": "Local history archive",
    "source": "Build a local history directory. Editors must enter the year and location of each exhibit. Optional audio narration is not approved.",
    "expect": [
      [
        "Deliverable",
        "local history directory"
      ],
      [
        "Features",
        "year"
      ],
      [
        "Features",
        "location"
      ]
    ],
    "forbid": [
      "audio narration"
    ],
    "answer": "The budget is INR 34000.",
    "clarify": [
      "Budget",
      "INR 34000"
    ]
  }
]
def write(name,data):
    (OUT/name).write_text(json.dumps(data,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
write("frozen-fixtures.json",FIXTURES)
def get_json(url):
    with urllib.request.urlopen(url,timeout=5) as response:return json.load(response)
tags=get_json("http://127.0.0.1:11434/api/tags")["models"]
model="qwen3.5:0.8b"
digest=next(m["digest"] for m in tags if m["name"]==model)
missing="qwen-unfog-verification-missing:uninstalled"
assert missing not in {m["name"] for m in tags}
sha=lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
report={"scope":"actual Edge -> actual Node API -> installed local Ollama; authored functional fixtures, not independent semantic gold","commit":subprocess.check_output(["git","-C",str(ROOT),"rev-parse","HEAD"],text=True).strip(),"model":model,"digest":digest,"fixture_sha256":sha(OUT/"frozen-fixtures.json"),"runtime_sha256":{f:sha(ROOT/f) for f in ("app.js","engine.js","index.html","server.js","modules/qwen-clause.cjs")},"trials":[]}
def save():write("live-results.json",report)
@contextmanager
def local_server(tag):
    with socket.socket() as s:
        s.bind(("127.0.0.1",0));port=s.getsockname()[1]
    env={k:v for k,v in os.environ.items() if not k.startswith("UNFOG_EXPERIMENTAL_")}
    env.update(UNFOG_PORT=str(port),UNFOG_MODEL=tag)
    proc=subprocess.Popen(["node","server.js"],cwd=ROOT,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    origin=f"http://127.0.0.1:{port}"
    try:
        for _ in range(100):
            if proc.poll() is not None:raise RuntimeError("Server exited")
            try:
                with urllib.request.urlopen(origin,timeout=1) as r:
                    if r.status==200:break
            except OSError:time.sleep(.1)
        else:raise RuntimeError("Server failed to start")
        yield origin
    finally:
        proc.terminate()
        try:proc.wait(timeout=5)
        except subprocess.TimeoutExpired:proc.kill();proc.wait()
def normalize(x):return x.replace("\r\n","\n")
def score(f,r):
    confirmed=r["confirmed"]
    gold=f["expect"]
    # one-to-one match; coverage is only a phrase/field proxy.
    matched={}
    def assign(i,seen):
        field,phrase=gold[i]
        for n,c in enumerate(confirmed):
            if n in seen or c["field"]!=field or phrase.casefold() not in c["evidence"].casefold():continue
            seen.add(n)
            if n not in matched or assign(matched[n],seen):matched[n]=i;return True
        return False
    for i in range(len(gold)):assign(i,set())
    bad=[c for c in confirmed if any(x.casefold() in c["evidence"].casefold() for x in f["forbid"])]
    return {"expected":len(gold),"matched":len(matched),"confirmed":len(confirmed),"forbidden":len(bad),"missed":[gold[i] for i in range(len(gold)) if i not in matched.values()],"forbidden_evidence":[c["evidence"] for c in bad]}
def extract(page,action,source):
    start=time.monotonic()
    with page.expect_response(lambda r:r.url.endswith("/api/analyze") and r.request.method=="POST",timeout=100000) as resp:action()
    r=resp.value
    if r.status!=200:raise AssertionError(f"live API HTTP {r.status}")
    data=r.json()
    page.wait_for_function("!document.getElementById('analyze').disabled && document.getElementById('modeStatus').textContent.includes('Qwen clause classification')",timeout=10000)
    result=page.evaluate("result")
    assert data["mode"]=="qwen" and data["model"]==model
    assert result["source"]==source and result["extractionMode"]=="qwen"
    assert page.evaluate("result.records.every(r=>r.span===null?r.evidence===null:result.source.slice(...r.span)===r.evidence)")
    assert page.evaluate("result.records.length===result.confirmed.length+result.unclear.length+result.missing.length")
    return result,round((time.monotonic()-start)*1000),data["elapsedMs"]
edge=Path(os.environ.get("ProgramFiles(x86)",r"C:\Program Files (x86)"))/"Microsoft/Edge/Application/msedge.exe"
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=str(edge),headless=True)
    with local_server(model) as origin:
        for f in FIXTURES:
            row={"id":f["id"],"domain":f["domain"],"functional":"failed","steps":[]}
            ctx=browser.new_context(viewport={"width":1440,"height":1000},permissions=["clipboard-read","clipboard-write"],accept_downloads=True)
            page=ctx.new_page();errors=[];requests=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.on("request",lambda q:requests.append(q.url))
            page.on("dialog",lambda d:d.accept())
            try:
                page.goto(origin)
                page.select_option("#mode","qwen");page.fill("#request",f["source"])
                result,wall,infer=extract(page,lambda:page.click("#analyze"),f["source"])
                row.update(initial_latency_ms=wall,initial_model_ms=infer,initial_semantics=score(f,result),initial_counts={k:len(result[k]) for k in ("confirmed","unclear","missing","checklist","questions")})
                row["steps"].append("actual inference; exact spans; original source; all decision groups")
                page.click("#tab-questions")
                assert result["questions"] and page.locator("#questions").inner_text().strip()
                page.click("#tab-deliverables")
                assert result["checklist"] and page.locator("#check-0").is_visible()
                page.check("#check-0");assert page.locator("#check-0").is_checked()
                row["steps"].append("questions and checklist interaction")
                page.click("#tab-brief")
                draft=page.locator("#draft").input_value()+"\nReview note from live workflow test."
                assert "Qwen source-clause candidates" in draft and f["source"] in draft
                page.fill("#draft",draft);page.click("#copyDraft")
                page.wait_for_function("document.getElementById('toast').textContent==='Copied to clipboard'")
                assert normalize(page.evaluate("navigator.clipboard.readText()"))==normalize(draft)
                with page.expect_download() as dl:page.click("#download")
                assert dl.value.suggested_filename=="unfog-brief.md"
                assert normalize(Path(dl.value.path()).read_text(encoding="utf-8"))==normalize(draft)
                row["steps"].append("editable brief; real clipboard; exact exported Markdown")
                page.fill("#answer",f["answer"])
                combined=f["source"]+"\n\nClient clarification:\n"+f["answer"]
                final,wall,infer=extract(page,lambda:page.click("#revalidate"),combined)
                row.update(clarification_latency_ms=wall,clarification_model_ms=infer,clarification_semantics=score(f,final),clarification_found=any(c["field"]==f["clarify"][0] and f["clarify"][1].casefold() in c["evidence"].casefold() for c in final["confirmed"]))
                assert page.locator("#request").input_value()==combined
                assert page.locator("#answer").input_value()==""
                row["steps"].append("real clarification reanalysis; combined source retained")
                assert not errors,errors
                assert all(x.startswith(origin+"/") for x in requests), "External browser request"
                row["functional"]="passed"
            except Exception as e:row["error"]=str(e)
            finally:
                row["page_errors"]=errors
                row["requests"]=len(requests)
                report["trials"].append(row);save();ctx.close()
                print(json.dumps({"id":row["id"],"functional":row["functional"],"initial":row.get("initial_semantics"),"clarification_found":row.get("clarification_found"),"error":row.get("error")}),flush=True)
    with local_server(missing) as origin:
        ctx=browser.new_context();page=ctx.new_page()
        try:
            page.goto(origin);page.select_option("#mode","qwen");page.fill("#request","Build a workshop scheduling form. The budget is INR 2000.")
            with page.expect_response(lambda r:r.url.endswith("/api/analyze"),timeout=100000) as resp:page.click("#analyze")
            assert resp.value.status==503
            page.wait_for_function("document.getElementById('modeStatus').textContent.includes('Fallback: review only')")
            assert page.evaluate("result.extractionMode==='review-only' && result.confirmed.length===0 && result.checklist.length===0 && result.readiness===0")
            page.click("#tab-brief");assert "Review-only fallback" in page.locator("#draft").input_value()
            report["failure_recovery"]={"passed":True,"http":503,"cause":"real Ollama uninstalled model tag; no model mock or global service interruption"}
        except Exception as e:report["failure_recovery"]={"passed":False,"error":str(e)}
        finally:ctx.close();save()
    browser.close()
initial=[r["initial_semantics"] for r in report["trials"] if "initial_semantics" in r]
clar=[r["clarification_semantics"] for r in report["trials"] if "clarification_semantics" in r]
def aggregate(xs):
    return {k:sum(x[k] for x in xs) for k in ("expected","matched","confirmed","forbidden")}
times=[r[k] for r in report["trials"] for k in ("initial_latency_ms","clarification_latency_ms") if k in r]
report["summary"]={"functional_passed":sum(r["functional"]=="passed" for r in report["trials"]),"total":len(FIXTURES),"initial":aggregate(initial),"after_clarification":aggregate(clar),"clarifications_confirmed":sum(r.get("clarification_found",False) for r in report["trials"]),"live_successful_analyses":len(times),"median_wall_ms":statistics.median(times) if times else None,"max_wall_ms":max(times) if times else None,"failure_recovery":report["failure_recovery"]["passed"]}
save();print("FINAL "+json.dumps(report["summary"]),flush=True)
sys.exit(0 if report["summary"]["functional_passed"]==len(FIXTURES) and report["failure_recovery"]["passed"] else 1)
