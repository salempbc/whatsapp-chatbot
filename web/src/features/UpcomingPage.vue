<script>
import GreetingReview from "../components/GreetingReview.vue";
export default {
  components: { GreetingReview },
  props: { context: { type: Object, required: true } },
  setup(props) { return props.context; }
};
</script>
<template>
    <main class="space-y-4">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-xl font-bold text-slate-900 dark:text-white">Upcoming Celebrations</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Next 30 days birthdays & anniversaries</p>
        </div>
        <button @click="loadData()" class="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-bold text-xs hover:bg-slate-100 shadow-sm">
          🔄 Refresh
        </button>
      </div>

      <GreetingReview :api="apiCall" />

      <!-- Subtab Switcher: Celebrations vs Message Templates -->
      <div class="flex p-1 bg-slate-100 dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800">
        <button type="button" class="flex-1 py-2 rounded-xl text-xs font-bold transition-all bg-white dark:bg-surface-dark text-indigo-600 dark:text-indigo-400 shadow-sm">
          🎂 Upcoming Celebrations ({{ (upcomingEvents.birthdays?.length || 0) + (upcomingEvents.weddings?.length || 0) }})
        </button>
        <button v-if="can('canManageTemplates')" type="button" class="flex-1 py-2 rounded-xl text-xs font-bold transition-all text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200" @click="currentTab = 'templates'">
          📝 Message Templates ({{ templates.length }})
        </button>
      </div>

      <!-- Birthdays Section -->
      <section class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 space-y-3 shadow-sm">
        <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
          <div class="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white text-sm">
            <span>🎂</span>
            <span>Birthdays ({{ upcomingEvents.birthdays?.length || 0 }})</span>
          </div>
          <span class="text-[11px] text-slate-400 font-semibold">Next 30 Days</span>
        </div>

          <div v-for="(b, bIdx) in (upcomingEvents?.birthdays || [])" :key="b?.member?._id || bIdx" class="p-3 rounded-xl border flex items-center justify-between transition-all" :class="b.isToday ? 'bg-amber-500/10 border-amber-500/30' : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'">
            <div class="flex items-center gap-3 min-w-0">
              <span :class="['px-2.5 py-1 rounded-lg text-xs font-bold border', b.isToday ? 'bg-amber-500 text-white border-amber-600 animate-pulse' : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800']">
                {{ b.isToday ? 'Today 🎉' : b.mmdd }}
              </span>
              <div class="min-w-0">
                <div class="font-bold text-slate-900 dark:text-white text-sm truncate">{{ b?.member?.name || 'Member' }}</div>
                <div class="text-[11px] text-slate-500 dark:text-slate-400 font-medium">{{ b?.member?.role || 'Member' }}</div>
              </div>
            </div>

            <button v-if="b?.member" @click="openWishModal(b.member, 'birthday')" class="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1 shadow-sm">
              <span>✨</span>
              <span>Wish</span>
            </button>
          </div>

          <div v-if="!upcomingEvents?.birthdays?.length" class="text-center py-4 text-xs text-slate-400">
            No birthdays in the next 30 days.
          </div>
      </section>

      <!-- Wedding Anniversaries Section -->
      <section class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 space-y-3 shadow-sm">
        <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
          <div class="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white text-sm">
            <span>💍</span>
            <span>Wedding Anniversaries ({{ upcomingEvents?.weddings?.length || 0 }})</span>
          </div>
          <span class="text-[11px] text-slate-400 font-semibold">Next 30 Days</span>
        </div>

        <div class="space-y-2">
          <div v-for="(w, wIdx) in (upcomingEvents?.weddings || [])" :key="w?.member?._id || wIdx" class="p-3 rounded-xl border flex items-center justify-between transition-all" :class="w.isToday ? 'bg-rose-500/10 border-rose-500/30' : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'">
            <div class="flex items-center gap-3 min-w-0">
              <span :class="['px-2.5 py-1 rounded-lg text-xs font-bold border', w.isToday ? 'bg-rose-500 text-white border-rose-600 animate-pulse' : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800']">
                {{ w.isToday ? 'Today 🎉' : w.mmdd }}
              </span>
              <div class="min-w-0">
                <div class="font-bold text-slate-900 dark:text-white text-sm truncate">{{ w?.member?.name || 'Member' }} & {{ w?.member?.spouseName || 'Spouse' }}</div>
                <div class="text-[11px] text-rose-600 dark:text-rose-400 font-medium">💍 Anniversary</div>
              </div>
            </div>

            <button v-if="w?.member" @click="openWishModal(w.member, 'wedding')" class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1 shadow-sm">
              <span>✨</span>
              <span>Wish</span>
            </button>
          </div>

          <div v-if="!upcomingEvents.weddings?.length" class="text-center py-4 text-xs text-slate-400">
            No wedding anniversaries in the next 30 days.
          </div>
        </div>
      </section>
    </main>
</template>
