<script>
import { ref, computed, watch } from "vue";
export default {
  props: { context: { type: Object, required: true } },
  setup(props) {
    const selectedDate = ref('');
    const selectedDay = computed(() => props.context.calendarMonthDays.value.find(day => day.dateStr === selectedDate.value));
    watch(props.context.calendarMonth, () => { selectedDate.value = ''; });
    return { ...props.context, selectedDate, selectedDay };
  }
};
</script>
<template>
<main class="feature-page calendar-page">
  <header class="page-heading"><div><h1>Calendar</h1><p>Services, meetings and church events</p></div><div class="page-actions"><button class="action-secondary" @click="exportICS">Export calendar</button><button class="action-primary" @click="openEventForm()">+ New event</button></div></header>
  <div class="calendar-layout">
    <section class="sheet calendar-sheet">
      <div class="sheet-heading"><h2>{{ calendarMonth.toLocaleString('en-IN', { month:'long',year:'numeric' }) }}</h2><div class="page-actions"><button class="action-secondary" aria-label="Previous month" @click="shiftCalendarMonth(-1)">‹</button><button class="action-secondary" @click="calendarMonth = new Date()">Today</button><button class="action-secondary" aria-label="Next month" @click="shiftCalendarMonth(1)">›</button></div></div>
      <div class="calendar-weekdays"><span v-for="day in ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']" :key="day">{{ day }}</span></div>
      <div class="calendar-grid">
        <div v-for="(cell,index) in calendarMonthDays" :key="index" class="calendar-cell" :class="{'blank-cell': !cell.day, 'selected-cell': selectedDate===cell.dateStr}">
          <button v-if="cell.day" class="calendar-day-button"  :aria-pressed="selectedDate===cell.dateStr" @click="selectedDate=cell.dateStr">
            <span class="calendar-day">{{ cell.day }}</span><span class="sr-only">{{ calendarMonth.toLocaleDateString('en-IN', {month:'long', year:'numeric'}) }}</span><span v-if="cell.events.length" class="calendar-count">{{ cell.events.length }} <span class="sr-only">events</span></span>
            <span v-for="(ev,eIdx) in cell.events.slice(0,2)" :key="eIdx" class="calendar-event" :class="'event-' + ev.type" :title="ev.label">{{ ev.label }}</span>
            <span v-if="cell.events.length>2" class="calendar-more">+{{ cell.events.length - 2 }} more</span>
          </button>
        </div>
      </div>
      <div v-if="selectedDay" class="calendar-selection" aria-live="polite"><strong>{{ new Date(selectedDay.dateStr + 'T00:00:00').toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'}) }}</strong><p v-if="!selectedDay.events.length" class="muted">No events scheduled for this day.</p><ul v-else><li v-for="(ev,index) in selectedDay.events" :key="index"><span class="status-tag capitalize">{{ ev.type === 'wedding' ? 'Anniversary' : ev.type }}</span> {{ ev.label }}</li></ul></div>
      <div class="calendar-legend"><span><i class="legend-dot event-church"></i> Church event</span><span><i class="legend-dot event-birthday"></i> Birthday</span><span><i class="legend-dot event-wedding"></i> Anniversary</span></div>
    </section>
    <section class="sheet event-list">
      <div class="sheet-heading"><h2>Events</h2><select v-model="eventFilter" aria-label="Filter events"><option value="all">All events</option><option value="upcoming">Upcoming</option><option value="past">Past</option></select></div>
      <div v-if="!filteredChurchEvents.length" class="empty-state compact"><h3>No events in this view</h3><button class="action-secondary" @click="openEventForm()">Schedule event</button></div>
      <article v-for="ev in filteredChurchEvents" :key="ev._id" class="event-row">
        <div class="event-date"><strong>{{ new Date(ev.startDate).toLocaleDateString('en-IN',{day:'numeric'}) }}</strong><small>{{ new Date(ev.startDate).toLocaleDateString('en-IN',{month:'short'}) }}</small></div>
        <div class="event-detail"><h3>{{ ev.title }}</h3><p>{{ [ev.startTime,ev.venue].filter(Boolean).join(' · ') || 'No time or venue specified' }}</p><span class="status-tag capitalize">{{ (ev.category || 'Event').replace(/_/g,' ') }}</span> <span v-if="ev.status !== 'scheduled'" class="status-tag capitalize">{{ ev.status }}</span><p v-if="ev.description">{{ ev.description }}</p><div class="page-actions"><button class="action-secondary" @click="openEventForm(ev)">Edit</button><button class="action-danger" @click="deleteEvent(ev._id)">Delete</button></div></div>
      </article>
    </section>
  </div>
</main>
</template>
