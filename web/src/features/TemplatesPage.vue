<script>
export default {
  props: { context: { type: Object, required: true } },
  setup(props) { return props.context; }
};
</script>
<template>
    <main class="space-y-4">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <button @click="currentTab = 'upcoming'" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 flex items-center justify-center font-bold text-sm" title="Back to Celebrations">←</button>
          <div>
            <h2 class="text-xl font-bold text-slate-900 dark:text-white">Message Templates Studio</h2>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{{ templates.length }} active church templates stored</p>
          </div>
        </div>
        <button @click="openTemplateForm()" class="btn-brand px-3.5 py-2.5 text-sm flex items-center gap-1.5 shadow-sm">
          <span>➕</span>
          <span>New</span>
        </button>
      </div>

      <!-- Subtab Switcher: Celebrations vs Message Templates -->
      <div class="flex p-1 bg-slate-100 dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800">
        <button type="button" class="flex-1 py-2 rounded-xl text-xs font-bold transition-all text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200" @click="currentTab = 'upcoming'">
          🎂 Upcoming Celebrations ({{ (upcomingEvents.birthdays?.length || 0) + (upcomingEvents.weddings?.length || 0) }})
        </button>
        <button type="button" class="flex-1 py-2 rounded-xl text-xs font-bold transition-all bg-white dark:bg-surface-dark text-indigo-600 dark:text-indigo-400 shadow-sm">
          📝 Message Templates ({{ templates.length }})
        </button>
      </div>

      <div class="space-y-3">
        <div v-for="t in templates" :key="t._id" class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 cursor-pointer hover:border-slate-300 dark:hover:border-slate-700 transition-all shadow-sm" @click="openTemplateForm(t)">
          <div class="flex items-center justify-between mb-2">
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border" :class="t.type === 'birthday' ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800' : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'">
              <span>{{ t.type === 'birthday' ? '🎂' : '💍' }}</span>
              <span>{{ t.type.toUpperCase() }}</span>
            </span>
            <span class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{{ t.category }}</span>
          </div>
          <p class="text-sm text-slate-700 dark:text-slate-300 line-clamp-3 leading-relaxed font-normal bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60 font-sans">{{ t.content }}</p>
        </div>
      </div>
    </main>
</template>
