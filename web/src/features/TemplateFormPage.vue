<script>
export default {
  props: { context: { type: Object, required: true } },
  setup(props) { return props.context; }
};
</script>
<template>
    <main class="space-y-4">
      <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 class="text-xl font-bold text-slate-900 dark:text-white">{{ tplForm._id ? '✏️ Edit Template' : '➕ New Template' }}</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400">Configure message template wording</p>
        </div>
        <button @click="currentTab = 'templates'" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold hover:bg-slate-200 flex items-center justify-center">✕</button>
      </div>

      <div class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 space-y-3.5 shadow-sm">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Event Type</label>
            <select v-model="tplForm.type" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none">
              <option value="birthday">Birthday</option>
              <option value="wedding">Wedding</option>
            </select>
          </div>
          <div>
            <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Category</label>
            <select v-model="tplForm.category" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none">
              <option value="formal">Formal</option>
              <option value="short">Short</option>
            </select>
          </div>
        </div>

        <div>
          <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Message Content</label>
          <textarea v-model="tplForm.content" rows="6" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Type template text..."></textarea>

          <div class="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 mt-2 space-y-1.5">
            <span class="font-bold text-slate-800 dark:text-slate-200">Quick Insert Tags (Tap to add):</span>
            <div class="flex flex-wrap gap-1 font-mono text-[10px]">
              <button @click="insertVariable('{name}')" class="bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-md font-bold border border-indigo-200 dark:border-indigo-800">{name}</button>
              <button @click="insertVariable('{age}')" class="bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-md font-bold border border-indigo-200 dark:border-indigo-800">{age}</button>
              <button @click="insertVariable('{designation}')" class="bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-md font-bold border border-indigo-200 dark:border-indigo-800">{designation}</button>
              <button @click="insertVariable('{suffix}')" class="bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-md font-bold border border-indigo-200 dark:border-indigo-800">{suffix}</button>
              <button @click="insertVariable('{husband}')" class="bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-md font-bold border border-indigo-200 dark:border-indigo-800">{husband}</button>
              <button @click="insertVariable('{wife}')" class="bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-md font-bold border border-indigo-200 dark:border-indigo-800">{wife}</button>
              <button @click="insertVariable('{years}')" class="bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-md font-bold border border-indigo-200 dark:border-indigo-800">{years}</button>
            </div>
          </div>
        </div>
      </div>

      <div class="flex gap-2.5">
        <button @click="saveTemplate" class="btn-brand flex-1 py-3.5 text-sm shadow-md" :disabled="saving">
          <span v-if="saving">⏳ Saving...</span>
          <span v-else>💾 Save Template</span>
        </button>
        <button v-if="tplForm._id" @click="deleteTemplate" class="px-4 py-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 font-bold hover:bg-rose-100 text-sm border border-rose-200 dark:border-rose-800">
          🗑 Delete
        </button>
      </div>
    </main>
</template>
