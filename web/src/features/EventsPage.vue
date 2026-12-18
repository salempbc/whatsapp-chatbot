<script>
export default {
  props: { context: { type: Object, required: true } },
  setup(props) { return props.context; }
};
</script>
<template>
    <main class="space-y-4">
      <div class="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 class="text-xl font-bold text-slate-900 dark:text-white">Church Calendar</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400">Services, prayer meetings & scheduled events</p>
        </div>
        <div class="flex items-center gap-2">
          <button @click="exportICS" class="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50 text-slate-700 dark:text-slate-300 shadow-sm flex items-center gap-1.5" title="Export to Apple/Google/Outlook Calendar">
            <span>📅</span>
            <span>Export .ics</span>
          </button>
          <button @click="openEventForm()" class="btn-brand px-3.5 py-2 text-xs font-bold shadow-sm flex items-center gap-1">
            <span>➕</span>
            <span>New Event</span>
          </button>
        </div>
      </div>

      <!-- Event Filters & Calendar Grid Switcher -->
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-1.5 text-xs font-semibold">
          <button @click="eventFilter = 'all'" :class="['px-3 py-1.5 rounded-xl transition-all', eventFilter === 'all' ? 'bg-indigo-600 text-white font-bold shadow-sm' : 'bg-slate-200/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300']">All ({{ churchEvents.length }})</button>
          <button @click="eventFilter = 'upcoming'" :class="['px-3 py-1.5 rounded-xl transition-all', eventFilter === 'upcoming' ? 'bg-indigo-600 text-white font-bold shadow-sm' : 'bg-slate-200/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300']">Upcoming</button>
          <button @click="eventFilter = 'past'" :class="['px-3 py-1.5 rounded-xl transition-all', eventFilter === 'past' ? 'bg-indigo-600 text-white font-bold shadow-sm' : 'bg-slate-200/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300']">Past</button>
        </div>
      </div>

      <!-- INTERACTIVE MONTH CALENDAR GRID -->
      <div class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div class="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
          <h3 class="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <span>🗓️</span>
            <span>{{ calendarMonth.toLocaleString('default', { month: 'long', year: 'numeric' }) }}</span>
          </h3>
          <div class="flex items-center gap-1">
            <button @click="shiftCalendarMonth(-1)" class="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-bold flex items-center justify-center">◀</button>
            <button @click="calendarMonth = new Date()" class="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-[10px] font-bold">Today</button>
            <button @click="shiftCalendarMonth(1)" class="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-bold flex items-center justify-center">▶</button>
          </div>
        </div>

        <!-- Weekday Headers -->
        <div class="grid grid-cols-7 text-center text-[10px] font-bold text-slate-400 uppercase">
          <span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span>
        </div>

        <!-- Month Day Cells -->
        <div class="grid grid-cols-7 gap-1 text-xs">
          <div v-for="(c, idx) in calendarMonthDays" :key="idx" class="min-h-[52px] p-1 rounded-xl border flex flex-col justify-between transition-colors" :class="c.day ? 'bg-slate-50 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-800/80 hover:border-indigo-400' : 'border-transparent'">
            <div v-if="c.day" class="font-bold text-[11px] text-slate-700 dark:text-slate-300">{{ c.day }}</div>
            <div v-if="c.events && c.events.length" class="space-y-0.5">
              <div v-for="(ev, eIdx) in c.events.slice(0, 2)" :key="eIdx" class="text-[9px] px-1 py-0.5 rounded truncate font-medium" :class="ev.type === 'church' ? 'bg-indigo-600 text-white font-bold' : ev.type === 'wedding' ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-white'">
                {{ ev.label }}
              </div>
              <div v-if="c.events.length > 2" class="text-[8px] text-slate-400 text-center font-bold">+{{ c.events.length - 2 }} more</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Events List -->
      <div v-if="filteredChurchEvents.length === 0" class="text-center py-12 px-6 rounded-3xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div class="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 mx-auto flex items-center justify-center text-3xl shadow-inner">
          📅
        </div>
        <div>
          <h4 class="text-base font-bold text-slate-800 dark:text-slate-100">No Church Events Scheduled</h4>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs mx-auto">
            Schedule worship services, prayer meetings, youth fellowships, or special church programs.
          </p>
        </div>
        <div class="pt-1">
          <button @click="openEventForm()" class="btn-brand px-5 py-2.5 text-xs font-bold shadow-md inline-flex items-center gap-1.5">
            <span>➕</span>
            <span>Schedule First Event</span>
          </button>
        </div>
      </div>

      <div v-else class="space-y-3">
        <div v-for="ev in filteredChurchEvents" :key="ev._id" class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 shadow-sm space-y-2.5">
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/50 dark:border-indigo-800/50">
                  {{ (ev.category || 'Event').replace(/_/g, ' ') }}
                </span>
                <span v-if="ev.status === 'completed'" class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">Completed</span>
                <span v-else-if="ev.status === 'cancelled'" class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-50 text-rose-600">Cancelled</span>
              </div>
              <h3 class="font-bold text-base text-slate-900 dark:text-white mt-1">{{ ev.title }}</h3>
            </div>
            <div class="flex items-center gap-1">
              <button @click="openEventForm(ev)" class="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs" title="Edit Event">✏️</button>
              <button @click="deleteEvent(ev._id)" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs" title="Delete Event">🗑</button>
            </div>
          </div>

          <p v-if="ev.description" class="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{{ ev.description }}</p>

          <div class="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/60">
            <span class="flex items-center gap-1">
              <span>📅</span>
              <span class="font-semibold text-slate-800 dark:text-slate-200">{{ new Date(ev.startDate).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) }}</span>
            </span>
            <span v-if="ev.startTime" class="flex items-center gap-1">
              <span>⏰</span>
              <span>{{ ev.startTime }}</span>
            </span>
            <span v-if="ev.venue" class="flex items-center gap-1">
              <span>📍</span>
              <span>{{ ev.venue }}</span>
            </span>
          </div>
        </div>
      </div>
    </main>
</template>
