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
  for width in (320,390,768,1024,1440,1920):
   ctx=browser.new_context(viewport={'width':width,'height':900},service_workers='block')
   page=ctx.new_page();errs=[];warnings=[];paths=[]
   page.on('pageerror',lambda e: errs.append(str(e)))
   page.on('console',lambda m: warnings.append(m.text) if m.type in ('warning','error') else None)
   signed_in=True
   completed_on_dashboard=False
   user={'id':'1','name':'Church Admin','role':'superadmin','permissions':permissions}
   def handle(route):
    nonlocal completed_on_dashboard
    url=urlparse(route.request.url)
    if not route.request.url.startswith(base):
     return route.fulfill(status=200,body='',content_type='application/javascript') if 'telegram.org' in url.netloc else route.abort()
    if url.path.startswith('/api/'):
     paths.append(url.path)
     endpoint=url.path[4:]
     if not signed_in and endpoint in ['/auth/verify','/me']:
      return route.fulfill(status=401,json={'error':'Unauthenticated'})
     if endpoint=='/workspace/overview':
      value={'date':'2026-12-18','generatedAt':'2026-12-18T06:30:00Z','unavailable':[],
             'membership':{'active':6,'total':6,'families':3},'tasks':{'stats':{'total':2,'active':1,'completed':1,'overdue':1},'due':[{'_id':'task1','title':'Prepare Sunday service','status':'todo','priority':'high','dueDate':'2026-12-17','assignee':'Church office'}],'urgent':[{'_id':'task1','title':'Prepare Sunday service','status':'todo','priority':'high','dueDate':'2026-12-17'}]},
             'agenda':{'total':1,'events':[{'_id':'example','title':'Sunday Worship','category':'worship','startDate':'2026-12-20','startTime':'09:00','status':'scheduled'}]},'greetings':{'today':1,'upcomingCount':1,'upcoming':[{'name':'Aaron Example','date':'12-18','type':'birthday','isToday':True}],'drafts':1,'pending':1,'shared':0,'skipped':0},
             'scheduler':{'recoveryIntervalMinutes':2,'jobs':[{'name':'morning','dueTime':'06:00','status':'completed','completedAt':'2026-12-18T00:30:00Z'},{'name':'reminder','dueTime':'20:00','status':'scheduled'}]}}
      if completed_on_dashboard:
       value['tasks']={'stats':{'total':2,'active':0,'completed':2,'overdue':0},'due':[],'urgent':[]}
      if user['role']=='volunteer':
       value.update(membership=None,tasks=None,agenda=None,scheduler=None)
      return route.fulfill(status=200,json=value)
     if endpoint=='/workspace/search':
      return route.fulfill(status=200,json={'results':[{'kind':'members','id':members[0]['_id'],'title':'Aaron Example','subtitle':'Pastor · Example'}] if user['role']=='superadmin' else []})
     if endpoint.startswith('/workspace/record/members/'):
      return route.fulfill(status=200,json=members[0])
     if endpoint=='/tasks/task1' and route.request.method=='PUT':
      completed_on_dashboard=True
      return route.fulfill(status=200,json={'_id':'task1','status':'completed'})
     data={'/auth/verify' :{'success':True,'user':user,'csrfToken':'fixture'},'/me':{'user':user},'/members':members,'/upcoming':{'birthdays':[{'member':members[0],'mmdd':'12-18','isToday':True}], 'weddings':[]},'/tasks':[{'_id':'task1','title':'Prepare Sunday service','status':'pending','priority':'high','dueDate':'2026-12-20','category':'general','description':'Review the order of service','subtasks':[],'notes':[],'attachments':[],'tags':['service']},{'_id':'task2','title':'Review announcements','status':'completed','priority':'low','category':'general','subtasks':[],'notes':[],'attachments':[],'tags':[]}],'/templates':[{'_id':'template1','type':'birthday','category':'formal','content':'May God bless you, {name}.'}],'/settings':{'sendTime':'06:00','reminderTime':'20:00','customFields':[]},'/users':{'users':[],'superAdminId':'1','currentUser':user},'/tasks/stats':{'total':2,'active':1,'completed':1,'overdue':1},'/events':[{'_id':'example','title':'Sunday Worship','category':'worship','startDate':'2026-12-20','startTime':'09:00','status':'scheduled'}],'/reports/stats':{'members':{'activeCount':6,'inactiveCount':0,'archivedCount':0}},'/reports/data-quality':{'healthScore':95,'inconsistencies':[{'name':'Aaron Example','issue':'Missing contact information','type':'warning'}]},'/errors':{'errors':[]},'/backup/health':{'success':True,'health':{'healthy':False}},'/auth/logout':{'success':True}}.get(endpoint,[])
     return route.fulfill(status=200,json=data)
    return route.continue_()
   ctx.route('**/*',handle)
   page.goto(base)
   page.wait_for_selector('.today-page',timeout=15000)
   page.wait_for_timeout(200)
   print('WIDTH',width,'initial calls',paths,flush=True)
   assert sorted(paths) == sorted(['/api/auth/verify','/api/me','/api/workspace/overview']), paths
   assert page.evaluate('document.documentElement.scrollWidth') <= width
   assert page.get_by_role('heading',name='Action queue').is_visible()
   page.get_by_role('button',name='High priority',exact=True).click()
   assert page.get_by_role('button',name='Complete Prepare Sunday service').is_visible()
   page.get_by_role('button',name='Due / overdue').click()
   page.get_by_role('button',name='14 days',exact=True).click()
   assert page.get_by_role('button',name='14 days',exact=True).get_attribute('aria-pressed')=='true'
   if width>=801:
    page.get_by_role('button',name='Collapse navigation').click()
    assert page.locator('.workspace').evaluate('(e)=>e.classList.contains("sidebar-collapsed")')
    page.get_by_role('button',name='Expand navigation').click()
   if width==1440:
    page.get_by_role('button',name='Complete Prepare Sunday service').click()
    page.get_by_text('No tasks in this view.',exact=True).wait_for()
    assert page.get_by_role('button',name='Complete Prepare Sunday service').count()==0
    assert '/api/tasks/task1' in paths
    page.get_by_role('button',name='Search',exact=True).click()
    page.get_by_role('combobox',name='Search workspace').fill('Aaron')
    page.get_by_role('option',name='Aaron Example',exact=False).wait_for()
    page.get_by_role('combobox',name='Search workspace').press('Enter')
    page.wait_for_selector('.member-editor-page')
    assert '/api/workspace/search' in paths and '/api/workspace/record/members/'+members[0]['_id'] in paths
    page.locator('.workspace-nav a').filter(has_text='Today').click()
    page.wait_for_selector('.today-page')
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
    assert page.locator('main h1').count() == 1, label
    if os.environ.get('SPBC_CAPTURE_DIR'): page.screenshot(path=f'{os.environ["SPBC_CAPTURE_DIR"]}/{label.lower()}-{width}.png')
    if label=='Calendar':
     page.locator('.calendar-day-button').filter(has_text='20').first.click()
     assert page.locator('.calendar-selection').is_visible()
     page.get_by_role('button',name='+ New event').click()
     page.get_by_role('dialog',name='Church event').wait_for()
     # The modal directive moves focus on the next animation frame.
     page.wait_for_function("() => document.querySelector('[role=dialog]')?.contains(document.activeElement)")
     for key in ('Tab','Shift+Tab'):
      page.keyboard.press(key)
      assert page.get_by_role('dialog').evaluate('(e)=>e.contains(document.activeElement)')
     page.keyboard.press('Escape')
     page.get_by_role('dialog').wait_for(state='hidden')
    if label=='Tasks':
     page.get_by_role('button',name='+ New task').click()
     page.get_by_role('dialog',name='Church task').wait_for()
     # The modal directive moves focus on the next animation frame.
     page.wait_for_function("() => document.querySelector('[role=dialog]')?.contains(document.activeElement)")
     for key in ('Tab','Shift+Tab'):
      page.keyboard.press(key)
      assert page.get_by_role('dialog').evaluate('(e)=>e.contains(document.activeElement)')
     page.keyboard.press('Escape')
     page.get_by_role('dialog').wait_for(state='hidden')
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
     page.get_by_role('button',name='Households',exact=True).click()
     page.wait_for_selector('.household-list')
     page.get_by_role('button',name='Members',exact=True).click()
     page.get_by_role('button',name='Select members').click()
     page.locator('.pick input').first.check()
     assert page.locator('.batch-bar').is_visible()
     page.get_by_role('button',name='Cancel selection').click()
     page.get_by_role('button',name='+ Add member').click()
     page.wait_for_selector('.member-editor-page')
     assert page.locator('main h1').inner_text() == 'Add member'
     assert page.evaluate('document.documentElement.scrollWidth') <= width
     if os.environ.get('SPBC_CAPTURE_DIR'): page.screenshot(path=f'{os.environ["SPBC_CAPTURE_DIR"]}/member-form-{width}.png')
     page.get_by_role('button',name='Fast entry',exact=True).click()
     page.wait_for_selector('.fast-entry-page')
     assert page.evaluate('document.documentElement.scrollWidth') <= width
     if os.environ.get('SPBC_CAPTURE_DIR'): page.screenshot(path=f'{os.environ["SPBC_CAPTURE_DIR"]}/fast-entry-{width}.png')
     page.get_by_role('button',name='Cancel',exact=True).click()
    if label=='Templates':
     page.get_by_role('button',name='Edit template').first.click()
     page.wait_for_selector('.template-editor')
     assert page.locator('textarea').input_value() == 'May God bless you, {name}.'
     page.get_by_role('button',name='Cancel',exact=True).click()
     page.get_by_role('button',name='+ New template').click()
     page.wait_for_selector('.template-editor')
     assert page.evaluate('document.documentElement.scrollWidth') <= width
     if os.environ.get('SPBC_CAPTURE_DIR'): page.screenshot(path=f'{os.environ["SPBC_CAPTURE_DIR"]}/template-form-{width}.png')
     page.get_by_role('button',name='Cancel',exact=True).click()
   page.get_by_role('button',name='Switch to dark theme').click()
   assert page.locator('html').evaluate('(e)=>e.classList.contains("dark")')
   if os.environ.get('SPBC_CAPTURE_DIR'): page.screenshot(path=f'{os.environ["SPBC_CAPTURE_DIR"]}/settings-dark-{width}.png')
   page.get_by_role('button',name='Switch to light theme').click()
   page.get_by_role('button', name='Search',exact=True).click()
   page.get_by_role('dialog',name='Search workspace').wait_for()
   page.keyboard.press('Escape')
   page.get_by_role('dialog').wait_for(state='hidden')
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
    assert page.get_by_role('button',name='Message templates',exact=False).count() == 0
    assert not errs, errs
    print('Volunteer route and navigation guard passed',flush=True)
    signed_in=False
    page.goto(base)
    page.get_by_role('heading',name='Sign in',exact=True).wait_for()
    assert page.get_by_label('Administrator passcode').is_visible()
    if os.environ.get('SPBC_CAPTURE_DIR'): page.screenshot(path=f'{os.environ["SPBC_CAPTURE_DIR"]}/sign-in-{width}.png')
   ctx.close()
  browser.close()
run()
srv.shutdown()
