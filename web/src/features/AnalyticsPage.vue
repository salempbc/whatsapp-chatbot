<script>
export default {
  props: { context: { type: Object, required: true } },
  setup(props) { return props.context; }
};
</script>
<template>
    <main class="space-y-4 min-w-0">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 class="text-xl font-bold text-slate-900 dark:text-white">Church Analytics & Health</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400">Demographic insights & database integrity score</p>
        </div>
        <button @click="loadData" class="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold" title="Refresh Reports">
          🔄 Refresh
        </button>
      </div>

      <!-- Health Score Card -->
      <div class="p-4 rounded-2xl bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/10 border border-indigo-500/20 shadow-sm flex items-center justify-between">
        <div>
          <div class="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Database Quality Score</div>
          <div class="text-2xl font-black text-slate-900 dark:text-white mt-0.5">
            {{ dataQuality?.healthScore !== undefined ? dataQuality.healthScore + '%' : '100%' }}
          </div>
          <div class="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {{ dataQuality?.inconsistencies?.length ? `${dataQuality.inconsistencies.length} record issue(s) detected` : 'All church records clean and validated' }}
          </div>
        </div>
        <div class="w-14 h-14 rounded-2xl bg-indigo-600/15 text-indigo-600 dark:text-indigo-400 font-bold flex items-center justify-center text-2xl">
          {{ (dataQuality?.healthScore || 100) >= 90 ? '🛡️' : '⚠️' }}
        </div>
      </div>

      <!-- Demographics Breakdown -->
      <div class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <h3 class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">📊 Member Demographics</h3>
        <div class="grid grid-cols-2 gap-2 text-xs">
          <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex justify-between items-center">
            <span class="text-slate-600 dark:text-slate-400">Active Members</span>
            <span class="font-extrabold text-slate-900 dark:text-white">{{ churchStats?.members?.activeCount || activeCount }}</span>
          </div>
          <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex justify-between items-center">
            <span class="text-slate-600 dark:text-slate-400">Inactive / Archived</span>
            <span class="font-extrabold text-slate-900 dark:text-white">{{ (churchStats?.members?.inactiveCount || 0) + (churchStats?.members?.archivedCount || 0) }}</span>
          </div>
        </div>

        <!-- Visual Age Distribution Bars -->
        <div class="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <div class="text-[11px] font-bold text-slate-500">Demographic Distribution</div>

          <div class="space-y-1.5 text-[11px]">
            <div>
              <div class="flex justify-between mb-0.5 text-slate-600 dark:text-slate-400">
                <span>Children & Teens (&lt;18)</span>
                <span class="font-bold">{{ members.filter(m => m.isChild || (getAge(m.dob) !== null && getAge(m.dob) < 18)).length }}</span>
              </div>
              <div class="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div class="h-full bg-emerald-500 rounded-full" :style="{ width: `${totalCount ? (members.filter(m => m.isChild || (getAge(m.dob) !== null && getAge(m.dob) < 18)).length / totalCount * 100) : 0}%` }"></div>
              </div>
            </div>

            <div>
              <div class="flex justify-between mb-0.5 text-slate-600 dark:text-slate-400">
                <span>Youth & Young Adults (18-35)</span>
                <span class="font-bold">{{ members.filter(m => !m.isChild && getAge(m.dob) !== null && getAge(m.dob) >= 18 && getAge(m.dob) <= 35).length }}</span>
              </div>
              <div class="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div class="h-full bg-indigo-500 rounded-full" :style="{ width: `${totalCount ? (members.filter(m => !m.isChild && getAge(m.dob) !== null && getAge(m.dob) >= 18 && getAge(m.dob) <= 35).length / totalCount * 100) : 0}%` }"></div>
              </div>
            </div>

            <div>
              <div class="flex justify-between mb-0.5 text-slate-600 dark:text-slate-400">
                <span>Adults (36-59)</span>
                <span class="font-bold">{{ members.filter(m => getAge(m.dob) !== null && getAge(m.dob) >= 36 && getAge(m.dob) < 60).length }}</span>
              </div>
              <div class="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div class="h-full bg-blue-500 rounded-full" :style="{ width: `${totalCount ? (members.filter(m => getAge(m.dob) !== null && getAge(m.dob) >= 36 && getAge(m.dob) < 60).length / totalCount * 100) : 0}%` }"></div>
              </div>
            </div>

            <div>
              <div class="flex justify-between mb-0.5 text-slate-600 dark:text-slate-400">
                <span>Senior Citizens (60+)</span>
                <span class="font-bold">{{ members.filter(m => getAge(m.dob) !== null && getAge(m.dob) >= 60).length }}</span>
              </div>
              <div class="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div class="h-full bg-purple-500 rounded-full" :style="{ width: `${totalCount ? (members.filter(m => getAge(m.dob) !== null && getAge(m.dob) >= 60).length / totalCount * 100) : 0}%` }"></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Task Completion Stats -->
      <div class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <h3 class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">✅ Administrative Task Execution</h3>
        <div class="grid grid-cols-3 gap-2 text-center text-xs">
          <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
            <div class="text-[10px] text-slate-400 uppercase font-bold">Total</div>
            <div class="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">{{ tasks.length }}</div>
          </div>
          <div class="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <div class="text-[10px] uppercase font-bold">Done</div>
            <div class="text-base font-extrabold mt-0.5">{{ tasks.filter(t => t.status === 'completed').length }}</div>
          </div>
          <div class="p-2.5 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <div class="text-[10px] uppercase font-bold">Overdue</div>
            <div class="text-base font-extrabold mt-0.5">{{ overdueTasksCount }}</div>
          </div>
        </div>
      </div>

      <!-- Data Quality Audit Inconsistencies -->
      <div class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <h3 class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">🛡️ Data Quality Audit</h3>
          <span class="text-xs text-indigo-600 dark:text-indigo-400 font-bold">{{ dataQuality?.inconsistencies?.length || 0 }} Issues</span>
        </div>

        <div v-if="!dataQuality?.inconsistencies?.length" class="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <span>✅</span>
          <span>Zero data quality issues found. All records meet church consistency criteria!</span>
        </div>

        <div v-else class="space-y-2 max-h-64 overflow-y-auto">
          <div v-for="(issue, idx) in (dataQuality?.inconsistencies || [])" :key="idx" class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-xs flex items-start gap-2">
            <span class="text-amber-500 mt-0.5">⚠️</span>
            <div class="flex-1">
              <div class="font-bold text-slate-900 dark:text-white">{{ issue.name || 'Member Record' }}</div>
              <div class="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">{{ issue.issue }}</div>
            </div>
            <span class="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-amber-500/10 text-amber-600 dark:text-amber-400">{{ issue.type || 'Warning' }}</span>
          </div>
        </div>
      </div>

      <!-- Quick Duplicate Member Merger Tool -->
      <div class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <h3 class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">🔀 Member Profile Merger</h3>
          <span class="text-[10px] text-slate-400">Reconcile Duplicates</span>
        </div>
        <p class="text-xs text-slate-500 dark:text-slate-400">Merge a duplicate record into a primary member profile to consolidate contact and family details.</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div>
            <label class="text-[11px] font-bold text-slate-700 dark:text-slate-300">Keep Primary Record</label>
            <select id="merge-target" class="w-full min-w-0 max-w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white">
              <option value="" disabled selected>Select primary member...</option>
              <option v-for="m in members" :key="m._id" :value="m._id">{{ m.name }} ({{ m.role || 'Member' }})</option>
            </select>
          </div>
          <div>
            <label class="text-[11px] font-bold text-slate-700 dark:text-slate-300">Merge & Archive Duplicate</label>
            <select id="merge-source" class="w-full min-w-0 max-w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white">
              <option value="" disabled selected>Select duplicate to merge...</option>
              <option v-for="m in members" :key="m._id" :value="m._id">{{ m.name }} ({{ m.role || 'Member' }})</option>
            </select>
          </div>
        </div>
        <button @click="() => {
          const t = document.getElementById('merge-target')?.value;
          const s = document.getElementById('merge-source')?.value;
          if (!t || !s) return tg.showAlert('Please select both a primary member and a duplicate member.');
          if (t === s) return tg.showAlert('Cannot merge a member into themselves.');
          mergeMemberAction(t, s);
        }" class="w-full py-2.5 rounded-xl btn-brand text-xs font-bold shadow-md">
          Consolidate & Merge Profiles
        </button>
      </div>

      <!-- System Error Logs & Audit Management Section -->
      <div class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div class="flex flex-wrap items-center gap-2 min-w-0">
            <h3 class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">🚨 System Error Log & Diagnostics</h3>
            <span v-if="errorStats.unresolved > 0" class="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
              {{ errorStats.unresolved }} Unresolved
            </span>
            <span v-else class="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              0 Errors
            </span>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 min-w-0">
            <button @click="loadErrorLogs" class="p-1.5 px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-300">
              🔄 Refresh
            </button>
            <button v-if="errorLogs.length > 0" @click="clearResolvedErrorsAction" class="p-1.5 px-2.5 rounded-xl border border-rose-200 dark:border-rose-900/40 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-[11px] font-bold text-rose-600 dark:text-rose-400">
              🧹 Purge Resolved
            </button>
          </div>
        </div>

        <p class="text-xs text-slate-500 dark:text-slate-400">
          Automated audit trail capturing Telegram bot interactions, API exceptions, and system runtime errors. Inspect stack traces and click "Copy for Developer" to report issues.
        </p>

        <!-- Search and Filters Bar -->
        <div class="flex flex-wrap items-center gap-2 pt-1">
          <div class="relative flex-1 min-w-[160px]">
            <input
              type="text"
              v-model="errorSearch"
              @keyup.enter="loadErrorLogs"
              placeholder="Filter errors by message, endpoint, or user..."
              class="w-full py-1.5 pl-8 pr-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <span class="absolute left-2.5 top-2 text-xs text-slate-400">🔍</span>
          </div>

          <div class="flex flex-wrap items-center gap-1 min-w-0 max-w-full bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            <button
              v-for="flt in [
                { id: 'all', label: 'All' },
                { id: 'unresolved', label: 'Active' },
                { id: 'resolved', label: 'Resolved' },
                { id: 'telegram', label: 'Telegram' },
                { id: 'express', label: 'API' }
              ]"
              :key="flt.id"
              @click="errorFilter = flt.id"
              class="px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all"
              :class="errorFilter === flt.id ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'"
            >
              {{ flt.label }}
            </button>
          </div>
        </div>

        <!-- Error List / Empty States -->
        <div v-if="errorLoading" class="py-8 text-center text-xs text-slate-400 animate-pulse">
          ⏳ Loading system audit logs...
        </div>

        <div v-else-if="!errorLogs.length" class="py-6 text-center rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
          <span class="text-xl block mb-1">✅</span>
          No errors recorded matching this criteria. System operating smoothly!
        </div>

        <div v-else class="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
          <div
            v-for="err in errorLogs"
            :key="err._id"
            class="p-3 rounded-xl border transition-all text-xs space-y-2 min-w-0 overflow-hidden"
            :class="err.resolved
              ? 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-75'
              : 'bg-white dark:bg-surface-2 border-rose-200/80 dark:border-rose-900/40 shadow-xs'"
          >
            <!-- Header Row -->
            <div class="flex flex-wrap items-start justify-between gap-2 min-w-0">
              <div class="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0 flex-1">
                <span
                  class="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider flex-shrink-0"
                  :class="{
                    'bg-sky-500/15 text-sky-600 dark:text-sky-400': err.source === 'telegram',
                    'bg-amber-500/15 text-amber-600 dark:text-amber-400': err.source === 'express',
                    'bg-purple-500/15 text-purple-600 dark:text-purple-400': err.source === 'scheduler',
                    'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400': err.source === 'client',
                    'bg-rose-500/15 text-rose-600 dark:text-rose-400': err.source === 'system'
                  }"
                >
                  {{ err.source }}
                </span>
                <span v-if="err.endpoint" class="font-mono text-[11px] font-bold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded max-w-[180px] sm:max-w-xs md:max-w-sm truncate inline-block align-middle" :title="err.endpoint">
                  {{ formatEndpoint(err.endpoint) }}
                </span>
                <span v-if="err.statusCode" class="text-[10px] font-bold text-slate-500 flex-shrink-0">
                  HTTP {{ err.statusCode }}
                </span>
                <span class="text-[10px] text-slate-400 font-medium flex-shrink-0">
                  {{ new Date(err.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }} IST
                </span>
              </div>

              <!-- Quick Action Pills -->
              <div class="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
                <button
                  @click="copyErrorDetails(err)"
                  class="px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/80 text-indigo-600 dark:text-indigo-400 font-bold text-[10px] flex items-center gap-1 transition-all"
                  title="Copy full markdown report to send to developer"
                >
                  📋 Copy for Dev
                </button>
                <button
                  v-if="!err.resolved"
                  @click="resolveErrorLogAction(err._id)"
                  class="px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/80 text-emerald-600 dark:text-emerald-400 font-bold text-[10px] flex items-center gap-1 transition-all"
                  title="Mark as investigated and resolved"
                >
                  ✅ Resolve
                </button>
                <button
                  @click="deleteErrorLogAction(err._id)"
                  class="p-1 rounded-lg text-slate-400 hover:text-rose-500 transition-all text-[11px]"
                  title="Delete log"
                >
                  🗑
                </button>
              </div>
            </div>

            <!-- Error Message -->
            <div class="font-bold text-slate-900 dark:text-white leading-snug break-words">
              {{ err.message }}
            </div>

            <!-- Metadata info -->
            <div class="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 min-w-0 flex-wrap">
              <span v-if="err.userName || (err.userId && err.userId !== 'anonymous')" class="truncate max-w-[200px]">
                👤 User: <b class="text-slate-700 dark:text-slate-300">{{ err.userName || err.userId }}</b>
              </span>
              <span v-if="err.resolved" class="text-emerald-600 dark:text-emerald-400 font-bold flex-shrink-0">
                ✓ Resolved by {{ err.resolvedBy || 'Admin' }}
              </span>
              <button
                @click="toggleErrorExpanded(err._id)"
                class="ml-auto text-indigo-600 dark:text-indigo-400 hover:underline font-bold text-[10px] flex-shrink-0"
              >
                {{ expandedErrorId === err._id ? '▲ Hide Stack & Context' : '▼ View Stack & Details' }}
              </button>
            </div>

            <!-- Expandable Stack Trace & Context -->
            <div v-if="expandedErrorId === err._id" class="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2 min-w-0 overflow-hidden">
              <div v-if="err.stack" class="min-w-0">
                <div class="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Stack Trace</div>
                <pre class="p-2.5 rounded-lg bg-slate-950 text-rose-300 font-mono text-[10px] overflow-x-auto whitespace-pre-wrap break-all leading-relaxed max-h-44">{{ err.stack }}</pre>
              </div>
              <div v-if="err.context && Object.keys(err.context).length > 0" class="min-w-0">
                <div class="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Execution Context</div>
                <pre class="p-2 rounded-lg bg-slate-900 text-slate-300 font-mono text-[10px] overflow-x-auto whitespace-pre-wrap break-all leading-relaxed max-h-32">{{ JSON.stringify(err.context, null, 2) }}</pre>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
</template>
