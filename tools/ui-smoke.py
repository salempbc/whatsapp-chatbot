"""Browser smoke checks using synthetic records only. Run npm run build first."""
import json, threading, functools, os
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
root=os.path.abspath('dist')
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
 def do_GET(self):
  if not os.path.isfile(self.translate_path(self.path)): self.path='/index.html'
  return super().do_GET()
srv=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root))
threading.Thread(target=srv.serve_forever,daemon=True).start()
base='http://127.0.0.1:'+str(srv.server_port)
members=[dict(_id=f'{i:024x}',name=n,role=r,familyName=f,dob='1990-08-12',birthday='08-12',isMarried=i%2==1,weddingDate='2018-06-04',wedding='06-04',spouseName='Example spouse',gender='male',isActive=True,status='active',phone='',address='',photo='') for i,(n,r,f) in enumerate([('Aaron Example','Pastor','Example'),('Beth Sample','Member','Sample'),('செல்வன் மாதிரி','Youth','மாதிரி'),('Daniel Example','Deacon','Example'),('Esther Sample','Member','Sample'),('Grace Sample','Member','Sample')],1)]
permissions={k:True for k in ['canManageMembers','canDeleteMembers','canManageEvents','canManageTasks','canSendGreetings','canManageTemplates','canViewAnalytics','canEditSettings','canManageUsers','canExportData']}
def run():
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
  for width in (320,390,768,1440):
   ctx=browser.new_context(viewport={'width':width,'height':900},service_workers='block')
   page=ctx.new_page();errs=[];warnings=[];paths=[]
   page.on('pageerror',lambda e: errs.append(str(e)))
   page.on('console',lambda m: warnings.append(m.text) if m.type in ('warning','error') else None)
   user={'id':'1','name':'Church Admin','role':'superadmin','permissions':permissions}
   def handle(route):
    url=urlparse(route.request.url)
    if not route.request.url.startswith(base):
     return route.fulfill(status=200,body='',content_type='application/javascript') if 'telegram.org' in url.netloc else route.abort()
    if url.path.startswith('/api/'):
     paths.append(url.path)
     endpoint=url.path[4:]
     data={'/auth/verify':{'success':True,'user':user,'csrfToken':'fixture'},'/me':{'user':user},'/members':members,'/upcoming':{'birthdays':[{'member':members[0],'mmdd':'12-18','isToday':True}], 'weddings':[]},'/settings':{'sendTime':'06:00','reminderTime':'20:00','customFields':[]},'/users':{'users':[],'superAdminId':'1','currentUser':user},'/tasks/stats':{'total':2,'active':1,'completed':1,'overdue':1},'/events':[{'_id':'example','title':'Sunday Worship','category':'worship','startDate':'2026-12-20','startTime':'09:00','status':'scheduled'}],'/reports/stats':None,'/reports/data-quality':None,'/errors':{'errors':[]},'/backup/health':{'success':True,'health':{'healthy':False}},'/auth/logout':{'success':True}}.get(endpoint,[])
     return route.fulfill(status=200,json=data)
    return route.continue_()
   ctx.route('**/*',handle)
   page.goto(base)
   page.wait_for_selector('.today-page',timeout=15000)
   page.wait_for_timeout(200)
   print('WIDTH',width,'initial calls',paths,flush=True)
   assert sorted(paths) == sorted(['/api/auth/verify','/api/me','/api/upcoming','/api/events','/api/tasks/stats']), paths
   if os.environ.get('SPBC_CAPTURE_DIR'): page.screenshot(path=f'{os.environ["SPBC_CAPTURE_DIR"]}/today-{width}.png')
   labels=['People','Calendar','Greetings','Tasks','Reports','Templates','Settings']
   for label in labels:
    if width<=800 and label not in ['People','Calendar','Greetings']:
     page.locator('.workspace-mobile-nav button').click()
     page.locator('.mobile-menu a').filter(has_text=label).click()
    else:
     sel='.workspace-mobile-nav a' if width<=800 else '.workspace-nav a'
     page.locator(sel).filter(has_text=label).click()
    page.wait_for_selector('#workspace-content main',timeout=10000)
    page.wait_for_timeout(100)
    measure=page.evaluate("()=>({document:document.documentElement.scrollWidth, viewport:innerWidth, heading:document.querySelector('main h1,main h2, main h3')?.innerText})")
    print(width,label,measure,flush=True)
    if measure['document'] > width:
     offenders = page.evaluate("""() => [...document.querySelectorAll('#workspace-content *')].map(e => ({tag:e.tagName, cls:String(e.className?.baseVal ?? e.className), text:(e.textContent || '').trim().slice(0,80), right:Math.round(e.getBoundingClientRect().right), clientWidth:e.clientWidth, scrollWidth:e.scrollWidth})).filter(e => e.right > innerWidth + 0.5).slice(0,15)""")
     print('Overflow diagnostics:', offenders, flush=True)
    assert measure['document'] <= width, (width,label,measure)
    if label=='Greetings':
     assert page.get_by_role('heading', name='Today’s greeting review').is_visible()
     page.get_by_role('button',name='Prepare drafts').click()
     page.get_by_text('Today’s drafts are ready.').wait_for()
     assert '/api/greetings/today/prepare' in paths
    if label=='People':
     if os.environ.get('SPBC_CAPTURE_DIR'): page.screenshot(path=f'{os.environ["SPBC_CAPTURE_DIR"]}/people-{width}.png')
     page.locator('input[placeholder^="Search name"]').fill('No such person')
     page.wait_for_timeout(50)
     assert 'No matching members found' in page.locator('main').inner_text()
     page.locator('input[placeholder^="Search name"]').fill('')
   assert not errs, errs
   print('pageerrors',errs, 'warnings', [w for w in warnings if 'Failed to load resource' not in w][:15],flush=True)
   if width == 1440:
    user.update(role='volunteer', permissions={'canSendGreetings':True})
    page.goto(base+'/people')
    page.wait_for_selector('.today-page')
    assert page.locator('.workspace-nav a').all_inner_texts() == ['Today', 'Greetings']
    assert page.get_by_role('button',name='+ Add member').count() == 0
    page.locator('.workspace-nav a').filter(has_text='Greetings').click()
    page.get_by_role('heading', name='Today’s greeting review').wait_for()
    assert page.get_by_role('button',name='📝 Message Templates',exact=False).count() == 0
    assert not errs, errs
    print('Volunteer route and navigation guard passed',flush=True)
   ctx.close()
  browser.close()
run()
srv.shutdown()
