"""Real-browser, real-API integration audit using an isolated Mongo database.
Run npm run build first. No production credentials or external bot requests.
"""
import base64, json, os, subprocess, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
server=subprocess.Popen(["node","--import","./tests/setup.js","tools/authenticated-audit-server.mjs"],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,bufsize=1)
findings=[]
visited=[]
def ready():
 for line in server.stdout:
  if line.startswith("AUDIT_READY "):
   return json.loads(line[len("AUDIT_READY "):])
  print("fixture:",line.rstrip(),flush=True)
 raise RuntimeError("Isolated test server failed")
def expect_ok(response):
 if not response.ok: raise AssertionError(f"{response.request.method} {response.url}: {response.status} {response.text()[:500]}")
 return response
def audit(page,name,errors):
 page.evaluate("""async()=>{await document.fonts.ready; await Promise.allSettled(document.getAnimations().filter(a=>a.effect?.getComputedTiming().endTime<1000).map(a=>a.finished));}""")
 page.wait_for_timeout(80)
 assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), f"Horizontal overflow: {name}"
 assert not errors, (name,errors)
 page.add_script_tag(path=str(ROOT/"node_modules/axe-core/axe.min.js"))
 result=page.evaluate("""async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});return r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))}""")
 findings.extend({"page":name,**v} for v in result)
 visited.append(name)
 print("AUDITED",name,"violations",[(v["id"],len(v["nodes"])) for v in result],flush=True)
 if result: print(json.dumps(result),flush=True)
def main():
 data=ready();base=data["url"]
 threading.Thread(target=lambda: [None for _ in server.stdout],daemon=True).start()
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE"),args=["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"])
  ctx=browser.new_context(viewport={"width":1440,"height":900},bypass_csp=True,service_workers="block",accept_downloads=True)
  ctx.route("**/*",lambda route: route.continue_() if route.request.url.startswith(base) else route.fulfill(status=200,body="",content_type="application/javascript") if "telegram.org" in route.request.url else route.abort())
  page=ctx.new_page();page.set_default_timeout(10000);errs=[]
  page.on("pageerror",lambda e:errs.append(str(e)))
  page.on("dialog",lambda d:d.accept())
  page.goto(base)
  page.get_by_label("Administrator passcode").wait_for()
  audit(page,"sign-in desktop",errs)
  page.get_by_label("Administrator passcode").fill(data["passcode"])
  page.get_by_role("button",name="Sign in",exact=True).click()
  page.locator(".today-page").wait_for()
  csrf=page.evaluate("sessionStorage.getItem('spbc_csrf_token')")
  assert csrf and len(csrf)==64
  api=ctx.request
  def call(path,method="GET",payload=None,code=None,token=True):
   response=api.fetch(base+"/api"+path,method=method,data=payload,headers={"X-CSRF-Token":csrf} if token else {})
   if code is not None: assert response.status==code,(path,response.status,response.text()[:400])
   else: expect_ok(response)
   return response
  def go(path,selector):
   page.goto(base+path);page.locator(selector).wait_for();page.wait_for_timeout(120)
  def nav(label,selector):
   page.locator(".workspace-nav a").filter(has_text=label).click()
   page.locator(selector).wait_for()
  audit(page,"today desktop",errs)
  if os.environ.get("AUDIT_SCAN_ONLY")=="1":
   for label,selector in [("People",".people-page"),("Calendar",".feature-page"),("Greetings",".greetings-page"),("Tasks",".feature-page"),("Templates",".feature-page"),("Reports",".feature-page"),("Settings",".settings-page")]:
    nav(label,selector);audit(page,label+" desktop",errs)
    if label=="People":
     page.get_by_role("button",name="Households",exact=True).click();page.locator(".household-list").wait_for();audit(page,"households desktop",errs)
     page.get_by_role("button",name="Members",exact=True).click()
     page.get_by_role("button",name="+ Add member").click();page.locator(".member-editor-page").wait_for();audit(page,"member editor desktop",errs)
     go("/people",".people-page")
     page.get_by_role("button",name="Fast entry",exact=True).click();page.locator(".fast-entry-page").wait_for();audit(page,"fast entry desktop",errs)
     go("/people",".people-page")
    if label in ["Calendar","Tasks"]:
     page.get_by_role("button",name="+ New "+("event" if label=="Calendar" else "task")).click()
     page.get_by_role("dialog").wait_for();audit(page,label+" dialog",errs);page.keyboard.press("Escape");page.get_by_role("dialog").wait_for(state="hidden")
    if label=="Templates":
     page.get_by_role("button",name="Edit template").first.click();page.locator(".template-editor").wait_for();audit(page,"template editor desktop",errs)
   page.set_viewport_size({"width":390,"height":844})
   for path,selector in [("/today",".today-page"),("/people",".people-page"),("/calendar",".feature-page"),("/greetings",".greetings-page"),("/tasks",".feature-page"),("/reports",".feature-page"),("/templates",".feature-page"),("/settings",".settings-page")]:
    go(path,selector);audit(page,path+" mobile",errs)
   page.get_by_role("button",name="Switch to dark theme").click();audit(page,"settings dark mobile",errs)
   browser.close();return
  assert call("/workspace/overview").json()["membership"]["active"]==2
  assert call("/workspace/search?q=Audit").json()["results"]
  # Real task completion from dashboard, persisted in database.
  page.get_by_role("button",name="Done: Complete Audit service preparation").click()
  page.get_by_text("No tasks in this view.",exact=True).wait_for()
  assert next(t for t in call("/tasks").json() if t["_id"]==data["task"])["status"]=="completed"
  # Directory, add/edit profile, archive and restore, household view, fast entry.
  nav("People",".people-page");audit(page,"people desktop",errs)
  page.get_by_role("button",name="Households",exact=True).click()
  page.locator(".household-list").wait_for();audit(page,"households desktop",errs)
  page.get_by_role("button",name="Members",exact=True).click()
  page.get_by_role("button",name="+ Add member").click()
  page.locator(".member-editor-page").wait_for();audit(page,"member editor desktop",errs)
  page.get_by_label("Full Name *").fill("Audit UI New Member");page.get_by_label("Gender *").select_option("female")
  page.get_by_role("button",name="Save member").click()
  page.locator(".people-page").wait_for()
  records=call("/members").json();new=next(m for m in records if m["name"]=="Audit UI New Member")
  page.locator(".member-row").filter(has_text="Audit UI New Member").locator("button.text-left").click()
  page.get_by_label("Contact Phone").fill("0000000000")
  page.get_by_role("button",name="Save member").click();page.locator(".people-page").wait_for()
  assert next(m for m in call("/members").json() if m["_id"]==new["_id"])["phone"]=="0000000000"
  pixel="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGMQKQgAIgYIBQAWTgNRo8kqfgAAAABJRU5ErkJggg=="
  page.locator(".member-row").filter(has_text="Audit UI New Member").locator("button.text-left").click()
  page.get_by_label("Profile photo").set_input_files({"name":"synthetic.png","mimeType":"image/png","buffer":base64.b64decode(pixel.split(",")[1])})
  page.get_by_role("button",name="Remove photo").wait_for()
  page.get_by_role("button",name="Save member").click();page.locator(".people-page").wait_for()
  assert call("/members/"+new["_id"]+"/photo").headers["content-type"]=="image/jpeg"
  call("/members/"+new["_id"]+"/photo","POST",{"photo":pixel})
  assert next(m for m in call("/members").json() if m["_id"]==new["_id"])["photo"]=="stored"
  assert call("/members/"+new["_id"]+"/photo").headers["content-type"]=="image/png"
  call("/members/"+new["_id"],"PUT",{"photoForGreetings":False})
  call("/members/"+new["_id"]+"/photo?purpose=greeting",code=404)
  call("/members/"+new["_id"],"PUT",{"photoForGreetings":True})
  call("/members/"+new["_id"]+"/photo?purpose=greeting")
  call("/members/"+new["_id"],"PUT",{"photo":""})
  call("/members/"+new["_id"]+"/photo",code=404)
  page.locator(".member-row").filter(has_text="Audit UI New Member").locator("button.text-left").click()
  page.get_by_role("button",name="Archive",exact=True).click();page.locator(".people-page").wait_for()
  page.get_by_label("Filter members").select_option("archived")
  page.get_by_text("Audit UI New Member",exact=True).wait_for()
  page.locator(".member-row").filter(has_text="Audit UI New Member").get_by_role("button",name="Restore").click()
  page.locator(".directory-list").wait_for();page.locator(".member-row").filter(has_text="Audit UI New Member").wait_for(state="hidden")
  assert next(m for m in call("/members").json() if m["_id"]==new["_id"])["status"]=="active"
  page.get_by_label("Filter members").select_option("active")
  page.get_by_role("button",name="Fast entry",exact=True).click();page.locator(".fast-entry-page").wait_for()
  audit(page,"fast entry desktop",errs)
  page.locator("#fast-name-input").fill("Audit Fast Member")
  page.get_by_role("button",name="Save and finish").click();page.locator(".people-page").wait_for()
  assert any(m["name"]=="Audit Fast Member" for m in call("/members").json())
  # Calendar and event editor interaction plus persistence.
  nav("Calendar",".feature-page");page.get_by_role("heading",name="Calendar",exact=True).wait_for();audit(page,"calendar desktop",errs)
  page.get_by_role("button",name="+ New event").click();dialog=page.get_by_role("dialog",name="Church event");dialog.wait_for();audit(page,"event dialog desktop",errs)
  page.locator("#app-eventForm-title").fill("Audit UI event")
  dialog.get_by_role("button",name="Save Event",exact=False).click();dialog.wait_for(state="hidden")
  assert any(e["title"]=="Audit UI event" for e in call("/events").json())
  # Task create/edit and status API.
  nav("Tasks",".feature-page");page.get_by_role("heading",name="Tasks",exact=True).wait_for();audit(page,"tasks desktop",errs)
  page.get_by_role("button",name="+ New task").click();dialog=page.get_by_role("dialog",name="Church task");dialog.wait_for();audit(page,"task dialog desktop",errs)
  page.locator("#app-taskForm-title").fill("Audit UI follow-up")
  dialog.get_by_role("button",name="Save",exact=False).click();dialog.wait_for(state="hidden")
  created=next(t for t in call("/tasks").json() if t["title"]=="Audit UI follow-up")
  call("/tasks/"+created["_id"],"PUT",{"status":"waiting"})
  assert next(t for t in call("/tasks").json() if t["_id"]==created["_id"])["status"]=="waiting"
  # Greetings: use only synthetic data, no actual delivery.
  call("/members/"+data["member"]+"/photo","POST",{"photo":pixel})
  nav("Greetings",".greetings-page");audit(page,"greetings desktop",errs)
  page.get_by_role("button",name="Prepare drafts").click();page.get_by_text("Today’s drafts are ready.").wait_for(timeout=20000)
  draft=page.locator(".greeting-draft").first;draft.wait_for()
  assert draft.get_by_role("link",name="Download photo").is_visible()
  assert call("/greetings/today").json()[0]["hasPhoto"] is True and "photo" not in call("/greetings/today").json()[0]
  draft.get_by_label("Greeting text").fill("Edited synthetic blessing.")
  draft.get_by_role("button",name="Save edit").click();page.get_by_text("Greeting updated.",exact=True).wait_for()
  draft.get_by_role("button",name="Mark as shared").click();page.get_by_text("Recorded as shared manually.").wait_for()
  assert any(g["status"]=="MARKED_AS_SHARED" and g["text"]=="Edited synthetic blessing." for g in call("/greetings/today").json())
  audit(page,"greetings review desktop",errs)
  # Template edit persistence (originally silently lost changes).
  nav("Templates",".feature-page");page.get_by_role("heading",name="Message templates",exact=True).wait_for();audit(page,"templates desktop",errs)
  page.get_by_role("button",name="Edit template").first.click();page.locator(".template-editor").wait_for();audit(page,"template editor desktop",errs)
  page.get_by_label("Message Content").fill("Updated synthetic template.")
  page.get_by_label("Category").select_option("poetic")
  page.get_by_role("button",name="Save Template").click();page.locator(".template-editor").wait_for(state="hidden")
  row=next(t for t in call("/templates").json() if t["_id"]==data["template"]);assert row["content"]=="Updated synthetic template." and row["category"]=="poetic"
  nav("Reports",".feature-page");page.get_by_role("heading",name="Reports",exact=True).wait_for();audit(page,"reports desktop",errs)
  assert "membership" in call("/reports/stats").json()
  nav("Settings",".settings-page");audit(page,"settings desktop",errs)
  page.get_by_label("Morning greeting schedule").fill("08:15")
  page.get_by_role("button",name="Save preferences",exact=True).first.click()
  page.get_by_role("button",name="Save preferences",exact=True).first.wait_for()
  assert call("/settings").json()["sendTime"]=="08:15"
  call("/settings","POST",{"sendTime":"99:00"},code=400)
  call("/templates/"+data["template"],"PUT",{"content":""},code=400)
  call("/templates/"+data["template"],"PUT",{"content":"CSRF not allowed"},code=403,token=False)
  # Read-only roles enter through real Telegram initData verification, never a mock route.
  for role,allowed in [("volunteer",["Today","Greetings"]),("staff",["Today","People","Calendar","Greetings","Tasks","Reports","Templates"]),("manager",["Today","Greetings","Settings"])]:
   guest=browser.new_context(viewport={"width":390,"height":844},service_workers="block",bypass_csp=True)
   guest.route("**/*",lambda r:r.continue_() if r.request.url.startswith(base) else r.fulfill(status=200,body="",content_type="application/javascript") if "telegram.org" in r.request.url else r.abort())
   auth=expect_ok(guest.request.get(base+"/api/auth/verify",headers={"Authorization":"Bearer "+data[role]})).json()
   gp=guest.new_page();gerrs=[];gp.on("pageerror",lambda e:gerrs.append(str(e)))
   gp.goto(base);gp.locator(".today-page").wait_for()
   assert [value.strip() for value in gp.locator(".workspace-nav a").all_inner_texts()]==allowed,(role,gp.locator(".workspace-nav a").all_inner_texts())
   assert guest.request.get(base+"/api/settings").status==403
   if role=="volunteer":
    assert guest.request.get(base+"/api/members").status==403
    payload=expect_ok(guest.request.get(base+"/api/upcoming")).json()
    assert payload["birthdays"] and "adminNotes" not in payload["birthdays"][0]["member"] and "address" not in payload["birthdays"][0]["member"]
   if role=="staff":
    assert guest.request.get(base+"/api/members?includeArchived=true").status==403
   if role=="manager":
    resp=guest.request.post(base+"/api/users",headers={"X-CSRF-Token":auth["csrfToken"]},data={"telegramId":"900000099","name":"Unauthorized escalation","role":"admin"})
    assert resp.status==403,(resp.status,resp.text())
   audit(gp,role+" mobile",gerrs);guest.close()
  page.set_viewport_size({"width":390,"height":844})
  for path,selector in [("/today",".today-page"),("/people",".people-page"),("/calendar",".feature-page"),("/greetings",".greetings-page"),("/tasks",".feature-page"),("/reports",".feature-page"),("/templates",".feature-page"),("/settings",".settings-page")]:
   go(path,selector);audit(page,path+" mobile",errs)
  page.get_by_role("button",name="Switch to dark theme").click()
  audit(page,"settings dark mobile",errs)
  page.locator(".mobile-lock").click()
  page.get_by_label("Administrator passcode").wait_for()
  assert api.get(base+"/api/me").status==401
  ctx.close();browser.close()
try:
 main()
finally:
 Path(os.environ.get("AUDIT_RESULTS","/tmp/spbc-authenticated-audit-results.json")).write_text(json.dumps({"visited":visited,"violations":findings},indent=2))
 server.terminate()
 try:server.wait(timeout=8)
 except subprocess.TimeoutExpired:server.kill()
 print("Audit visited",len(visited),"states; violations",len(findings),flush=True)
if findings and os.environ.get("AUDIT_STRICT")=="1":sys.exit(1)
