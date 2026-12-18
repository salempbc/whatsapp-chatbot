<script>
import { computed,ref } from "vue";
import DistributionChart from "../components/DistributionChart.vue";
export default {
  components:{DistributionChart},
  props: { context: { type: Object, required: true } },
  setup(props) {
    const c=props.context;
    const membership=computed(()=>c.churchStats.value?.membership||c.churchStats.value?.members||null);
    const taskReport=computed(()=>c.churchStats.value?.tasks||null);
    const greetingReport=computed(()=>c.churchStats.value?.greetings||null);
    const qualityFilter=ref("all"),qualityQuery=ref(""),qualityPage=ref(1);
    const qualityIssues=computed(()=>(c.dataQuality.value?.issues||c.dataQuality.value?.inconsistencies||[]).filter(i=>
      (qualityFilter.value==="all"||String(i.severity||i.type).toUpperCase()===qualityFilter.value)&&
      (String(i.memberName||i.name)+" "+i.issue).toLowerCase().includes(qualityQuery.value.toLowerCase())));
    const issuePages=computed(()=>Math.max(1,Math.ceil(qualityIssues.value.length/8)));
    const visibleIssues=computed(()=>qualityIssues.value.slice((Math.min(qualityPage.value,issuePages.value)-1)*8,Math.min(qualityPage.value,issuePages.value)*8));
    const groups=values=>Object.entries(values||{}).map(([label,value])=>({label,value}));
    const ordered=values=>groups(values).sort((a,b)=>b.value-a.value||a.label.localeCompare(b.label)).slice(0,8);
    const memberBreakdown=computed(()=>membership.value?[
      {label:"Active",value:membership.value.activeCount,tone:"green"},{label:"Inactive",value:membership.value.inactiveCount},
      {label:"Transferred",value:membership.value.transferredCount},{label:"Deceased",value:membership.value.deceasedCount},{label:"Archived",value:membership.value.archivedCount,tone:"gray"}]:[]);
    const taskBreakdown=computed(()=>taskReport.value?[{label:"Completed",value:taskReport.value.completed,tone:"green"},{label:"Open",value:taskReport.value.open,tone:"amber"},{label:"Cancelled",value:taskReport.value.cancelled,tone:"gray"}]:[]);
    const greetingBreakdown=computed(()=>greetingReport.value?[{label:"Marked shared",value:greetingReport.value.sharedCount,tone:"green"},{label:"Skipped",value:greetingReport.value.skippedCount,tone:"gray"},{label:"Awaiting action",value:Math.max(0,greetingReport.value.totalPrepared-greetingReport.value.sharedCount-greetingReport.value.skippedCount),tone:"amber"}]:[]);
    return {...c,membership,taskReport,greetingReport,qualityFilter,qualityQuery,qualityPage,qualityIssues,issuePages,visibleIssues,groups,ordered,memberBreakdown,taskBreakdown,greetingBreakdown};
  }
};
</script>
<template>
    <main class="feature-page reports-page">

      <header class="page-heading"><div><h1>Reports</h1><p>Congregation statistics, data quality and diagnostics</p></div><button class="action-secondary" @click="loadData">Refresh</button></header>
      <div class="report-metrics">
        <div><span>Active members</span><strong>{{ membership?.activeCount ?? '—' }}</strong><small>{{ membership?.familiesCount ?? '—' }} households</small></div>
        <div><span>Open tasks</span><strong>{{ taskReport?.open ?? '—' }}</strong><small>{{ taskReport?.overdue ?? '—' }} overdue</small></div>
        <div><span>Upcoming events</span><strong>{{ churchStats?.events?.upcoming ?? '—' }}</strong><small>Scheduled or draft</small></div>
        <div><span>Data quality</span><strong>{{ dataQuality?.healthScore!=null ? dataQuality.healthScore+'%' : '—' }}</strong><small>{{ dataQuality?.issuesFound ?? dataQuality?.inconsistencies?.length ?? '—' }} issues</small></div>
      </div>
      <div class="report-chart-grid">
        <DistributionChart title="Membership records" description="Current lifecycle status" :entries="memberBreakdown" :total="membership?.totalRecords"/>
        <DistributionChart title="Age distribution" description="Active members with recorded dates of birth" :entries="groups(membership?.ageGroups)" :total="membership?.activeCount"/>
        <DistributionChart title="Tasks by status" description="All recorded tasks" :entries="taskBreakdown" :total="taskReport?.total"/>
        <DistributionChart title="Greeting review · this year" description="Manually marked statuses, not delivery receipts" :entries="greetingBreakdown" :total="greetingReport?.totalPrepared"/>
        <DistributionChart title="Church roles" description="Top eight active-member roles" :entries="ordered(membership?.roles)" :total="membership?.activeCount"/>
        <DistributionChart title="Ministries" description="Top eight assigned ministries" :entries="ordered(membership?.ministries)" :total="membership?.activeCount"/>
      </div>
      <section class="sheet quality-workspace">
        <div class="sheet-heading"><div><h2>Data quality</h2><p class="muted">{{ dataQuality?.totalChecked ?? '—' }} records checked · {{ dataQuality?.affectedRecords ?? '—' }} affected</p></div><span class="muted">{{ qualityIssues.length }} matching issues</span></div>
        <div class="dashboard-filter-row"><label class="quality-search"><span class="sr-only">Search data quality issues</span><input type="search" v-model="qualityQuery" @input="qualityPage=1" placeholder="Find a name or issue"/></label><label class="quality-filter"><span>Severity</span><select v-model="qualityFilter" @change="qualityPage=1"><option value="all">All</option><option>CRITICAL</option><option>HIGH</option><option>MEDIUM</option><option>WARNING</option></select></label></div>
        <p v-if="!dataQuality" class="overview-empty">Data quality report unavailable.</p><p v-else-if="!visibleIssues.length" class="overview-empty">No matching issues.</p>
        <div v-else class="quality-rows"><div v-for="(issue,index) in visibleIssues" :key="(issue.id||index)+issue.issue" class="quality-row"><span class="priority-tag" :class="['HIGH','CRITICAL'].includes(issue.severity||issue.type)?'priority-urgent':'priority-high'">{{ issue.severity || issue.type || 'Issue' }}</span><div><strong>{{ issue.memberName||issue.name||'Member record' }}</strong><small>{{ issue.issue }}</small></div><button v-if="issue.id && can('canManageMembers')" class="action-secondary" @click="openWorkspaceRecord('members',issue.id)">Open record</button></div></div>
        <div v-if="issuePages>1" class="dashboard-footer"><button class="action-secondary" :disabled="qualityPage<=1" @click="qualityPage--">Previous</button><span>Page {{ Math.min(qualityPage,issuePages) }} of {{ issuePages }}</span><button class="action-secondary" :disabled="qualityPage>=issuePages" @click="qualityPage++">Next</button></div>
      </section>
      <div class="report-grid report-tools">
      <!-- Quick Duplicate Member Merger Tool -->
      <div v-if="can('canManageMembers') && can('canDeleteMembers')" class="sheet report-section">
        <div class="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <h3 class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider"> Merge duplicate records</h3>
          <span class="text-[10px] text-slate-400">Reconcile Duplicates</span>
        </div>
        <p class="text-xs text-slate-500 dark:text-slate-400">Merge a duplicate record into a primary member profile to consolidate contact and family details.</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div>
            <label for="merge-target" class="text-[11px] font-bold text-slate-700 dark:text-slate-300">Keep Primary Record</label>
            <select id="merge-target" class="w-full min-w-0 max-w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white">
              <option value="" disabled selected>Select primary member...</option>
              <option v-for="m in members" :key="m._id" :value="m._id">{{ m.name }} ({{ m.role || 'Member' }})</option>
            </select>
          </div>
          <div>
            <label for="merge-source" class="text-[11px] font-bold text-slate-700 dark:text-slate-300">Merge & Archive Duplicate</label>
            <select id="merge-source" class="w-full min-w-0 max-w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white">
              <option value="" disabled selected>Select duplicate to merge...</option>
              <option v-for="m in members" :key="m._id" :value="m._id">{{ m.name }} ({{ m.role || 'Member' }})</option>
            </select>
          </div>
        </div>
        <button @click="() => {
          const t = document.getElementById('merge-target')?.value;
          const s = document.getElementById('merge-source')?.value;
          if (!t || !s) return showToast('Select both a primary member and a duplicate member.');
          if (t === s) return showToast('Cannot merge a member into themselves.');
          mergeMemberAction(t, s);
        }" class="w-full py-2.5 rounded-xl btn-brand text-xs font-bold shadow-md">
          Merge profiles
        </button>
      </div>

      </div>
      <!-- System Error Logs & Audit Management Section -->
      <div class="sheet report-section">
        <div class="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div class="flex flex-wrap items-center gap-2 min-w-0">
            <h3 class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider"> System diagnostics</h3>
            <span v-if="errorStats.unresolved > 0" class="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
              {{ errorStats.unresolved }} Unresolved
            </span>
            <span v-else class="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              {{ errorStats.unresolved === null ? "Status unavailable" : "0 unresolved" }}
            </span>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 min-w-0">
            <button @click="loadErrorLogs" class="p-1.5 px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-300">
               Refresh
            </button>
            <button v-if="can('canEditSettings') && errorLogs.some(e=>e.resolved)" @click="clearResolvedErrorsAction" class="p-1.5 px-2.5 rounded-xl border border-rose-200 dark:border-rose-900/40 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-[11px] font-bold text-rose-600 dark:text-rose-400">
               Purge Resolved
            </button>
          </div>
        </div>

        <p class="text-xs text-slate-500 dark:text-slate-400">
          Automated audit trail capturing Telegram bot interactions, API exceptions, and system runtime errors. Inspect stack traces and click "Copy detailseloper" to report issues.
        </p>

        <!-- Search and Filters Bar -->
        <div class="flex flex-wrap items-center gap-2 pt-1">
          <div class="relative flex-1 min-w-[160px]">
            <input
              type="text"
              v-model="errorSearch"
              @keyup.enter="loadErrorLogs"
              aria-label="Search error logs" placeholder="Filter errors by message, endpoint, or user..."
              class="w-full py-1.5 pl-8 pr-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />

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
              @click="errorFilter = flt.id" :aria-pressed="errorFilter===flt.id"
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

          No matching error records in this view.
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
                   Copy details
                </button>
                <button
                  v-if="can('canEditSettings') && !err.resolved"
                  @click="resolveErrorLogAction(err._id)"
                  class="px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/80 text-emerald-600 dark:text-emerald-400 font-bold text-[10px] flex items-center gap-1 transition-all"
                  title="Mark as investigated and resolved"
                >
                   Resolve
                </button>
                <button
                  v-if="can('canEditSettings')" @click="deleteErrorLogAction(err._id)"
                  class="p-1 rounded-lg text-slate-400 hover:text-rose-500 transition-all text-[11px]"
                  title="Delete log"
                >Delete</button>
              </div>
            </div>

            <!-- Error Message -->
            <div class="font-bold text-slate-900 dark:text-white leading-snug break-words">
              {{ err.message }}
            </div>

            <!-- Metadata info -->
            <div class="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 min-w-0 flex-wrap">
              <span v-if="err.userName || (err.userId && err.userId !== 'anonymous')" class="truncate max-w-[200px]">
                 User: <b class="text-slate-700 dark:text-slate-300">{{ err.userName || err.userId }}</b>
              </span>
              <span v-if="err.resolved" class="text-emerald-600 dark:text-emerald-400 font-bold flex-shrink-0">
                 Resolved by {{ err.resolvedBy || 'Admin' }}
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
