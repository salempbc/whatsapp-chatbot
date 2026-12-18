<script setup>
import { computed } from 'vue';
import WorkspaceIcon from '../components/WorkspaceIcon.vue';
import { hasPermission } from '../lib/navigation.js';
const props = defineProps({ context: { type: Object, required: true } });
const c = props.context; // shared feature state; refs stay reactive across lazy views
const today = new Intl.DateTimeFormat('en-IN', { weekday:'long', day:'numeric', month:'long', year:'numeric', timeZone:'Asia/Kolkata' }).format(new Date());
const allowed = key => hasPermission(c.currentUser.value, key);
const todayMMDD = new Intl.DateTimeFormat('en-CA',{month:'2-digit',day:'2-digit',timeZone:'Asia/Kolkata'}).formatToParts(new Date());
const todayKey = todayMMDD.find(p=>p.type==='month').value+'-'+todayMMDD.find(p=>p.type==='day').value;
const dateOrder = item => (item.mmdd < todayKey ? '1-' : '0-') + (item.mmdd || '99-99');
const upcoming = computed(() => [...(c.upcomingEvents.value?.birthdays || []).map(item=>({...item, kind:'Birthday'})), ...(c.upcomingEvents.value?.weddings || []).map(item=>({...item, kind:'Anniversary'}))].sort((a,b)=>dateOrder(a).localeCompare(dateOrder(b))).slice(0,6));
const dateKey = new Intl.DateTimeFormat("en-CA", { timeZone:"Asia/Kolkata", year:"numeric",month:"2-digit",day:"2-digit" }).format(new Date());
const scheduled = computed(() => c.churchEvents.value.filter(e => e.status !== "cancelled" && String(e.startDate || "").slice(0,10) >= dateKey).sort((a,b)=>String(a.startDate).localeCompare(String(b.startDate))));
const events = computed(() => scheduled.value.slice(0,5));
</script>
<template>
  <main class="today-page">
    <div class="today-heading"><div><p class="today-date">{{ today }}</p><h1>Today</h1></div><button v-if="allowed('canManageMembers')" class="workspace-primary" @click="c.openMemberForm()">+ Add member</button></div>
    <div class="today-metrics">
      <button v-if="allowed('canSendGreetings')" class="overview-metric" @click="c.currentTab.value='upcoming'"><span class="metric-label"><WorkspaceIcon name="heart"/>Celebrations</span><strong>{{ c.upcomingEvents.value.birthdays.length + c.upcomingEvents.value.weddings.length }}</strong><small>Next 30 days <WorkspaceIcon name="arrow"/></small></button>
      <button v-if="allowed('canManageEvents')" class="overview-metric" @click="c.currentTab.value='events'"><span class="metric-label"><WorkspaceIcon name="calendar"/>Upcoming events</span><strong>{{ scheduled.length }}</strong><small>Calendar <WorkspaceIcon name="arrow"/></small></button>
      <button v-if="allowed('canManageTasks')" class="overview-metric" @click="c.currentTab.value='tasks'"><span class="metric-label"><WorkspaceIcon name="tasks"/>Open tasks</span><strong>{{ c.taskStats.value.active ?? 0 }}</strong><small>View task list <WorkspaceIcon name="arrow"/></small></button>
    </div>
    <div class="today-grid">
      <section v-if="allowed('canSendGreetings')" class="overview-panel">
        <div class="overview-panel-head"><div><h2>Upcoming celebrations</h2></div><button class="overview-link" @click="c.currentTab.value='upcoming'">View all <WorkspaceIcon name="arrow"/></button></div>
        <div v-if="upcoming.length" class="overview-list"><div v-for="(item,index) in upcoming" :key="item._id || item.name + index" class="overview-list-row"><span class="overview-initial">{{ (item.name || item.member?.name || 'M').slice(0,1) }}</span><div><strong>{{ item.name || item.member?.name || 'Member' }}</strong><small>{{ item.kind }}</small></div><span>{{ item.isToday ? 'Today' : item.mmdd || item.date || '' }}</span></div></div>
        <p v-else class="overview-empty">No upcoming celebrations.</p>
      </section>
      <section v-if="allowed('canManageEvents')" class="overview-panel">
        <div class="overview-panel-head"><div><h2>Calendar</h2></div><button class="overview-link" @click="c.currentTab.value='events'">Open calendar <WorkspaceIcon name="arrow"/></button></div>
        <div v-if="events.length" class="overview-list"><div v-for="event in events" :key="event._id || event.title" class="overview-list-row"><span class="overview-initial"><WorkspaceIcon name="calendar"/></span><div><strong>{{ event.title || event.name }}</strong><small>{{ (event.category || 'Event').replace(/_/g,' ') }}</small></div><span>{{ event.startDate ? new Date(event.startDate + (event.startDate.length===10 ? "T00:00:00" : "")).toLocaleDateString("en-IN",{day:"numeric",month:"short"}) : "" }}</span></div></div>
        <p v-else class="overview-empty">No scheduled events.</p>
      </section>
      <section v-if="allowed('canManageTasks')" class="overview-panel">
        <div class="overview-panel-head"><div><h2>Administrative tasks</h2></div><button class="overview-link" @click="c.currentTab.value='tasks'">Manage tasks <WorkspaceIcon name="arrow"/></button></div>
        <div class="overview-task-counts"><div><strong>{{ c.taskStats.value.overdue ?? 0 }}</strong><small>Overdue</small></div><div><strong>{{ c.taskStats.value.completed ?? 0 }}</strong><small>Completed</small></div></div>
        <button class="overview-link" @click="c.openTaskForm()">+ New task</button>
      </section>
      <section v-if="allowed('canManageMembers')" class="overview-panel">
        <div class="overview-panel-head"><div><h2>People</h2></div></div>
        <div class="overview-quick-actions"><button @click="c.currentTab.value='members'"><WorkspaceIcon name="people"/>Browse members <WorkspaceIcon name="arrow"/></button><button @click="c.openMemberForm()"><WorkspaceIcon name="document"/>Register a member <WorkspaceIcon name="arrow"/></button></div>
      </section>
    </div>
  </main>
</template>
