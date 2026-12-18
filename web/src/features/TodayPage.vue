<script setup>
import { computed, ref } from "vue";
import WorkspaceIcon from "../components/WorkspaceIcon.vue";
import ScheduleStatus from "../components/ScheduleStatus.vue";
import { hasPermission } from "../lib/navigation.js";
const props=defineProps({context:{type:Object,required:true}});
const c=props.context;
const data=computed(()=>c.workspaceOverview.value);
const allowed=key=>hasPermission(c.currentUser.value,key);
const today=computed(()=>new Intl.DateTimeFormat("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"Asia/Kolkata"}).format(data.value?.date?new Date(data.value.date+"T00:00:00Z"):new Date()));
const count=value=>Number.isFinite(value)?value:"—";
const tasks=computed(()=>data.value?.tasks);
const greetings=computed(()=>data.value?.greetings);
const agenda=computed(()=>data.value?.agenda);
const membership=computed(()=>data.value?.membership);
const taskView=ref("due");
const busy=ref(null);
const issue=ref("");
const range=ref(7);
const selection=computed(()=>tasks.value?.[taskView.value]||[]);
const stats=computed(()=>tasks.value?.stats);
const metrics=computed(()=>[
  allowed("canSendGreetings")&&{label:"Celebrations today",value:greetings.value?.today,sub:greetings.value?greetings.value.pending+" drafts to review":"Unavailable",icon:"heart",page:"upcoming"},
  allowed("canManageTasks")&&{label:"Open tasks",value:stats.value?.active,sub:stats.value?stats.value.overdue+" overdue":"Unavailable",icon:"tasks",page:"tasks",tone:stats.value?.overdue>0?"attention":""},
  allowed("canManageEvents")&&{label:"Events · next 30 days",value:agenda.value?.total,sub:"Open church calendar",icon:"calendar",page:"events"},
  allowed("canManageMembers")&&{label:"Active members",value:membership.value?.active,sub:membership.value?membership.value.families+" households":"Unavailable",icon:"people",page:"members"}
].filter(Boolean));
const dayAfter=(date,n)=>{const d=new Date(date+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const agendaItems=computed(()=>{
  if(!data.value?.date)return [];
  const end=dayAfter(data.value.date,range.value-1);
  return (agenda.value?.events||[]).filter(e=>e.startDate<=end);
});
const visibleCelebrations=computed(()=>greetings.value?.upcoming?.slice(0,6)||[]);
const dateLabel=iso=>{const date=new Date(String(iso||"").slice(0,10)+"T00:00:00Z");return Number.isFinite(date.getTime())?new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"short",timeZone:"Asia/Kolkata"}).format(date):"No date";};
const celebrationDate=key=>{const year=Number(data.value?.date?.slice(0,4)||new Date().getFullYear())+(key<data.value?.date?.slice(5)?1:0);return dateLabel(year+"-"+key);};
const complete=async task=>{
  if(busy.value)return;
  busy.value=task._id;issue.value="";
  try{await c.completeDashboardTask(task._id);}catch(e){issue.value=e.message||"Could not complete task.";}finally{busy.value=null;}
};
const openTasks=(filter="all")=>{c.taskFilter.value=filter;c.navigatePage("tasks");};
const updated=computed(()=>data.value?.generatedAt?new Intl.DateTimeFormat("en-IN",{hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:true,timeZone:"Asia/Kolkata"}).format(new Date(data.value.generatedAt)):"");
const totalTasks=computed(()=>stats.value?.total||0);
const completion=computed(()=>totalTasks.value?Math.round(stats.value.completed/totalTasks.value*100):0);
</script>
<template>
  <main class="today-page desktop-dashboard">
    <header class="today-heading dashboard-heading">
      <div><p class="today-date">{{ today }} · IST</p><h1>Today</h1></div>
      <div class="dashboard-heading-actions">
        <span v-if="updated" class="last-updated">Updated {{ updated }}</span>
        <button class="action-secondary" @click="c.loadData"><WorkspaceIcon name="refresh"/> Refresh</button>
        <button v-if="allowed('canManageMembers')" class="workspace-primary" @click="c.openMemberForm()">+ Add member</button>
      </div>
    </header>
    <div v-if="data?.unavailable?.length" class="dashboard-warning" role="status">Some sections could not be loaded. Refresh to retry. Unavailable values are shown as a dash.</div>
    <section v-if="metrics.length" class="dashboard-metrics" aria-label="Key church information">
      <button v-for="metric in metrics" :key="metric.label" :class="['dashboard-metric',metric.tone]" @click="c.navigatePage(metric.page)">
        <span class="dashboard-metric-icon"><WorkspaceIcon :name="metric.icon"/></span>
        <span class="metric-label">{{ metric.label }}</span><strong>{{ count(metric.value) }}</strong>
        <span class="metric-caption">{{ metric.sub }}<WorkspaceIcon name="arrow"/></span>
      </button>
    </section>

    <div class="dashboard-layout">
      <div class="dashboard-column">
        <section v-if="allowed('canManageTasks')" class="overview-panel dashboard-panel" aria-labelledby="task-queue-title">
          <div class="overview-panel-head"><div><h2 id="task-queue-title">Action queue</h2><p>Follow-ups requiring attention</p></div><button class="overview-link" @click="openTasks('all')">All tasks <WorkspaceIcon name="arrow"/></button></div>
          <div class="dashboard-filter-row">
            <div class="seg" aria-label="Task priority view"><button v-for="view in [{id:'due',label:'Due / overdue'},{id:'urgent',label:'High priority'}]" :key="view.id" :aria-pressed="taskView===view.id" @click="taskView=view.id">{{ view.label }}</button></div>
            <button class="action-secondary" @click="c.openTaskForm()">+ Task</button>
          </div>
          <p v-if="issue" class="dashboard-warning" role="alert">{{ issue }}</p>
          <p v-if="!tasks" class="overview-empty">Task information is unavailable.</p>
          <p v-else-if="!selection.length" class="overview-empty">No tasks in this view.</p>
          <div v-else class="dashboard-task-list">
            <div class="dashboard-task-header" aria-hidden="true"><span>Task &amp; assignee</span><span>Due</span><span>Priority</span><span>Action</span></div>
            <div v-for="task in selection" :key="task._id" class="dashboard-task-row">
              <button class="dashboard-record" @click="c.openWorkspaceRecord('tasks',task._id)"><strong>{{ task.title }}</strong><small>{{ task.assignee || 'Unassigned' }} · {{ (task.status||'todo').replace(/_/g,' ') }}</small></button>
              <span :class="['due-label',task.dueDate && task.dueDate<data.date?'late':'']">{{ dateLabel(task.dueDate) }}<small v-if="task.dueTime">{{ task.dueTime }}</small></span>
              <span :class="['priority-tag','priority-'+task.priority]">{{ task.priority || 'Normal' }}</span>
              <button class="action-secondary complete-task" :disabled="busy!==null" :aria-label="(busy===task._id?'Saving…':'Done: Complete ')+task.title" @click="complete(task)"><WorkspaceIcon name="check"/><span>{{ busy===task._id?'Saving…':'Done' }}</span></button>
            </div>
          </div>
          <div class="dashboard-footer" v-if="stats"><span>{{ stats.active }} open · {{ stats.overdue }} overdue</span><button class="overview-link" @click="openTasks('overdue')">View overdue</button></div>
        </section>
        <section v-if="allowed('canManageEvents')" class="overview-panel dashboard-panel" aria-labelledby="agenda-title">
          <div class="overview-panel-head"><div><h2 id="agenda-title">Church agenda</h2><p>Upcoming scheduled events</p></div><button class="overview-link" @click="c.openEventForm()">+ Event</button></div>
          <div class="dashboard-filter-row"><div class="seg" aria-label="Agenda range"><button v-for="days in [7,14,30]" :key="days" :aria-pressed="range===days" @click="range=days">{{ days }} days</button></div><button class="overview-link" @click="c.navigatePage('events')">Calendar <WorkspaceIcon name="arrow"/></button></div>
          <p v-if="!agenda" class="overview-empty">Agenda unavailable.</p>
          <p v-else-if="!agendaItems.length" class="overview-empty">No scheduled events in the next {{ range }} days.</p>
          <div v-else class="agenda-list"><button v-for="event in agendaItems" :key="event._id" class="dashboard-agenda-row" @click="c.openWorkspaceRecord('events',event._id)">
            <span class="agenda-date"><strong>{{ event.startDate.slice(-2) }}</strong><small>{{ dateLabel(event.startDate).split(' ').slice(1).join(' ') }}</small></span>
            <span class="agenda-description"><strong>{{ event.title }}</strong><small>{{ event.venue || 'Church' }} · {{ (event.category||'Event').replace(/_/g,' ') }}</small></span>
            <span class="agenda-time">{{ event.isAllDay?'All day':event.startTime||'Time unset' }}</span><WorkspaceIcon name="arrow"/>
          </button></div>
          <div v-if="agenda?.total>agenda.events.length" class="dashboard-footer"><span>First {{ agenda.events.length }} of {{ agenda.total }} events in 30 days.</span></div>
        </section>
      </div>

      <div class="dashboard-column">
        <section v-if="allowed('canSendGreetings')" class="overview-panel dashboard-panel">
          <div class="overview-panel-head"><div><h2>Greeting review</h2><p>Today's private review</p></div><button class="overview-link" @click="c.navigatePage('upcoming')">Open <WorkspaceIcon name="arrow"/></button></div>
          <div v-if="greetings" class="greeting-dashboard">
            <div class="greeting-totals"><div><strong>{{ greetings.pending }}</strong><span>To review</span></div><div><strong>{{ greetings.shared }}</strong><span>Marked shared</span></div><div><strong>{{ greetings.skipped }}</strong><span>Skipped</span></div></div>
            <div v-if="greetings.drafts" class="dashboard-stacked" role="img" :aria-label="greetings.shared+' marked shared, '+greetings.pending+' to review, '+greetings.skipped+' skipped'"><span class="chart-done" :style="{flex:greetings.shared}"></span><span class="chart-open" :style="{flex:greetings.pending}"></span><span class="chart-skipped" :style="{flex:greetings.skipped}"></span></div>
            <p v-else class="muted">No drafts recorded yet.</p>
            <button class="action-primary full-width" @click="c.navigatePage('upcoming')">{{ greetings.drafts?'Review greetings':'Open greetings' }}</button>
          </div><p v-else class="overview-empty">Greeting information is unavailable.</p>
        </section>
        <section v-if="allowed('canSendGreetings')" class="overview-panel dashboard-panel">
          <div class="overview-panel-head"><div><h2>Celebrations</h2><p>Next 30 days <span v-if="greetings">· {{ greetings.upcomingCount }} total</span></p></div><button class="overview-link" @click="c.navigatePage('upcoming')">View all</button></div>
          <p v-if="!greetings" class="overview-empty">Celebration information is unavailable.</p><p v-else-if="!visibleCelebrations.length" class="overview-empty">No celebrations recorded.</p>
          <div v-else class="celebration-dashboard"><div v-for="(item,i) in visibleCelebrations" :key="item.name+item.date+i" class="celebration-dash-row"><span class="overview-initial"><WorkspaceIcon :name="item.type==='wedding'?'heart':'calendar'"/></span><div><strong>{{ item.name }}<template v-if="item.spouseName"> &amp; {{ item.spouseName }}</template></strong><small>{{ item.type==='wedding'?'Anniversary':'Birthday' }}</small></div><time :class="{late:item.isToday}">{{ item.isToday?'Today':celebrationDate(item.date) }}</time></div></div>
        </section>
        <section v-if="allowed('canManageTasks') && stats" class="overview-panel dashboard-panel">
          <div class="overview-panel-head"><div><h2>Task completion</h2><p>All recorded tasks</p></div><button class="overview-link" @click="openTasks('completed')">Completed</button></div>
          <div class="dashboard-chart"><div class="chart-number"><strong>{{ completion }}%</strong><span>{{ stats.completed }} of {{ totalTasks }} tasks</span></div><div class="dashboard-stacked" role="img" :aria-label="completion+' percent complete'"><span :style="{flex:stats.completed}" class="chart-done"></span><span :style="{flex:stats.active}" class="chart-open"></span><span :style="{flex:Math.max(0,totalTasks-stats.completed-stats.active)}" class="chart-skipped"></span></div><div class="chart-legend"><span><i class="chart-done"/>Completed {{ stats.completed }}</span><span><i class="chart-open"/>Open {{ stats.active }}</span><span><i class="chart-skipped"/>Other {{ Math.max(0,totalTasks-stats.completed-stats.active) }}</span></div></div>
        </section>
        <section v-if="allowed('canEditSettings')" class="overview-panel dashboard-panel">
          <div class="overview-panel-head"><div><h2>Automations today</h2><p>Indian Standard Time</p></div><button class="overview-link" @click="c.navigatePage('settings')">Settings</button></div><ScheduleStatus :value="data?.scheduler"/>
        </section>
        <section v-if="allowed('canManageMembers')" class="overview-panel dashboard-panel">
          <div class="overview-panel-head"><h2>People</h2><button class="overview-link" @click="c.navigatePage('members')">Directory</button></div><div class="overview-quick-actions"><button @click="c.openFastEntry()"><WorkspaceIcon name="people"/> Fast entry <WorkspaceIcon name="arrow"/></button><button @click="c.openImportModal()"><WorkspaceIcon name="document"/> Import member CSV <WorkspaceIcon name="arrow"/></button></div>
        </section>
      </div>
    </div>
  </main>
</template>
