<script>
import { ref } from "vue";
import ScheduleStatus from "../components/ScheduleStatus.vue";
export default {
  components:{ScheduleStatus},
  props: { context: { type: Object, required: true } },
  setup(props) {
    const photoTesting=ref(false),photoTestMessage=ref('');
    async function verifyPhotoStorage(){
      photoTesting.value=true;photoTestMessage.value='';
      try { const result=await props.context.apiCall('/actions/test-photo-storage','POST');photoTestMessage.value=result.message; }
      catch(e){photoTestMessage.value=e.message||'Photo storage verification failed.';}
      finally{photoTesting.value=false;}
    }
    return {...props.context,photoTesting,photoTestMessage,verifyPhotoStorage};
  }
};
</script>
<template>
    <main class="feature-page settings-page">
      <header class="page-heading"><div><h1>Settings</h1><p>Preferences, access, integrations and recovery</p></div><button v-if="can('canEditSettings')" class="action-primary" @click="saveSettings" :disabled="saving">{{ saving ? 'Saving…' : 'Save preferences' }}</button></header>
      <nav class="settings-index" aria-label="Settings sections"><a v-if="can('canEditSettings')" href="#automation-settings">Automation</a><a v-if="can('canEditSettings')" href="#integration-settings">Integrations</a><a v-if="can('canEditSettings')" href="#data-settings">Data and backups</a><a v-if="can('canManageUsers')" href="#access-settings">User access</a></nav>
      <section v-if="can('canEditSettings')" class="sheet dashboard-panel"><div class="sheet-heading"><div><h2>Scheduled jobs today</h2><p class="muted">Recovery and completion status</p></div><button class="action-secondary" @click="loadData">Refresh</button></div><ScheduleStatus :value="schedulerStatus"/></section>
      <!-- Feature Automation Toggles -->
      <section id="automation-settings" v-if="can('canEditSettings')" class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 space-y-3 shadow-sm">
        <h3 class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Automations</h3>
        <label class="flex items-center justify-between py-1 cursor-pointer">
          <div>
            <div class="font-bold text-slate-900 dark:text-white text-sm"> Birthday Automation</div>
            <div class="text-xs text-slate-500 dark:text-slate-400">Include birthdays in the daily greeting workflow</div>
          </div>
          <input type="checkbox" v-model="settings.enableBirthdays" class="ios-switch"  />
        </label>
        <div class="border-t border-slate-200 dark:border-slate-800"></div>
        <label class="flex items-center justify-between py-1 cursor-pointer">
          <div>
            <div class="font-bold text-slate-900 dark:text-white text-sm"> Wedding Automation</div>
            <div class="text-xs text-slate-500 dark:text-slate-400">Include anniversaries in the daily greeting workflow</div>
          </div>
          <input type="checkbox" v-model="settings.enableWeddings" class="ios-switch"  />
        </label>
      </section>

      <!-- Message templates Direct Card -->
      <section v-if="can('canManageTemplates')" class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 space-y-3 shadow-sm">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">

            <div>
              <div class="font-bold text-slate-900 dark:text-white text-sm">Message templates</div>
              <div class="text-xs text-slate-500 dark:text-slate-400">Manage reusable messages for birthdays and weddings</div>
            </div>
          </div>
          <button class="action-secondary" @click="currentTab='templates'">Manage templates</button>
        </div>
      </section>

      <!-- Broadcast Schedule -->
      <section v-if="can('canEditSettings')" class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 space-y-3 shadow-sm">
        <h3 class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Daily Schedule (IST)</h3>
        <div class="flex items-center justify-between py-1">
          <span class="text-sm font-semibold text-slate-800 dark:text-slate-200">Morning greeting schedule</span>
          <input aria-label="Morning greeting schedule" type="time" v-model="settings.sendTime" class="w-32 py-1.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 font-bold text-center focus:outline-none"  />
        </div>
        <div class="border-t border-slate-200 dark:border-slate-800"></div>
        <div class="flex items-center justify-between py-1">
          <span class="text-sm font-semibold text-slate-800 dark:text-slate-200">Evening administrator reminder</span>
          <input aria-label="Evening administrator reminder" type="time" v-model="settings.reminderTime" class="w-32 py-1.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 font-bold text-center focus:outline-none"  />
        </div>
      </section>

      <!-- Dynamic Custom Fields Builder -->
      <section v-if="can('canEditSettings')" class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 space-y-3 shadow-sm">
        <div class="flex items-center justify-between">
          <h3 class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Custom Member Attributes</h3>
          <button @click="settings.customFields.push({ id: 'custom_' + Date.now(), label: '', type: 'text' })" class="text-indigo-600 dark:text-indigo-400 font-bold text-xs">+ Add Attribute</button>
        </div>
        <div v-for="(field, idx) in settings.customFields" :key="idx" class="flex items-center gap-2">
          <input type="text" v-model="field.label" :aria-label="'Attribute name ' + (idx+1)" placeholder="e.g. Blood Group, Area..." class="flex-1 py-1.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          <select :aria-label="'Attribute type ' + (idx+1)" v-model="field.type" class="w-24 py-1.5 px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs focus:outline-none">
            <option value="text">Text</option>
            <option value="date">Date</option>
            <option value="number">Number</option>
          </select>
          <button @click="settings.customFields.splice(idx, 1); showToast('Attribute removed')" class="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 font-bold hover:bg-rose-100 flex items-center justify-center">Remove</button>
        </div>
        <div v-if="!settings.customFields?.length" class="text-center py-2 text-xs text-slate-400">No custom attributes defined.</div>
      </section>

      <button v-if="can('canEditSettings')" @click="saveSettings" class="btn-brand w-full py-3.5 text-sm shadow-md" :disabled="saving">
        <span v-if="saving">⏳ Saving Preferences...</span>
        <span v-else> Save preferences</span>
      </button>

      <!-- AI Generative Wishing Config (Featured at top) -->
      <section id="integration-settings" v-if="can('canEditSettings')" class="p-4 rounded-2xl bg-gradient-to-br from-indigo-50/70 to-purple-50/50 dark:from-indigo-950/40 dark:to-purple-950/20 border-2 border-indigo-200 dark:border-indigo-800 space-y-3.5 shadow-sm">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2.5">

            <div>
              <h3 class="text-sm font-bold text-slate-900 dark:text-white">Greeting text provider</h3>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">Optional Gemini integration for Tamil greeting drafts</p>
            </div>
          </div>
          <span class="text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider" :class="settings.geminiApiKey ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'">
            {{ settings.geminiApiKey ? 'Key configured' : 'Local templates' }}
          </span>
        </div>

        <div>
          <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">Google Gemini API key</label>
          <div class="flex gap-2">
            <input aria-label="Google Gemini API key" type="password" v-model="settings.geminiApiKey" placeholder="Paste your Gemini AI Studio API key here (AIzaSy...)" class="flex-1 min-w-0 py-2 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-inner" />
            <button type="button" @click="testGeminiKey" :disabled="testingGemini" class="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm flex items-center gap-1.5 transition-all flex-shrink-0 disabled:opacity-50">
              <span v-if="testingGemini">⏳ Testing...</span>
              <span v-else> Test Key</span>
            </button>
          </div>
          <p class="text-[10px] text-slate-500 dark:text-slate-400 mt-1.5 flex items-center justify-between">
            <span>Leave blank anytime to use built-in curated pastoral church blessings without an API key.</span>
            <button type="button" v-if="can('canEditSettings')" @click="saveSettings" class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline ml-2">Save key</button>
          </p>
        </div>
      </section>

      <!-- Tools & Database Operations -->
      <section id="data-settings" v-if="can('canEditSettings')" class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 space-y-2 shadow-sm">
        <h3 class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">Operations & Backups</h3>
        <div class="grid grid-cols-2 gap-2">
          <button v-if="can('canManageMembers')" @click="openImportModal" class="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 hover:bg-blue-50 border border-blue-200 dark:border-blue-900 text-left transition-colors">

            <div class="font-bold text-blue-900 dark:text-blue-300 text-xs mt-1">Import members</div>
            <div class="text-[10px] text-blue-600 dark:text-blue-400">Upload 500+ members</div>
          </button>
          <button v-if="can('canExportData')" @click="exportCSV" class="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 hover:bg-emerald-50 border border-emerald-200 dark:border-emerald-900 text-left transition-colors">

            <div class="font-bold text-emerald-900 dark:text-emerald-300 text-xs mt-1">Download CSV</div>
            <div class="text-[10px] text-emerald-600 dark:text-emerald-400">Export member directory</div>
          </button>
          <button v-if="can('canExportData')" @click="openDirectory" class="p-3 rounded-xl bg-purple-50/60 dark:bg-purple-950/30 hover:bg-purple-50 border border-purple-200 dark:border-purple-900 text-left transition-colors">

            <div class="font-bold text-purple-900 dark:text-purple-300 text-xs mt-1">Print Directory</div>
            <div class="text-[10px] text-purple-600 dark:text-purple-400">Printable Church PDF</div>
          </button>
          <button v-if="can('canSendGreetings')" @click="triggerAction('trigger-today')" class="p-3 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/30 hover:bg-indigo-50 border border-indigo-200 dark:border-indigo-900 text-left transition-colors">

            <div class="font-bold text-indigo-900 dark:text-indigo-300 text-xs mt-1">Scan Today's Review</div>
            <div class="text-[10px] text-indigo-600 dark:text-indigo-400">Prepare greetings for review</div>
          </button>
        </div>
      </section>

      <section v-if="can('canEditSettings')" class="sheet form-sheet">
        <div class="sheet-heading"><h2>Member photo storage</h2><span class="status-tag">{{ settings.photoStorageMode === 'blomp' ? 'Blomp configured' : settings.photoStorageMode === 'incomplete' ? 'Configuration incomplete' : 'MongoDB / Telegram' }}</span></div>
        <p class="muted text-sm">New portraits use private Blomp storage when configured. The morning greeting review sends approved portraits to the primary administrator’s private Telegram chat.</p>
        <button v-if="settings.photoStorageMode==='blomp'" class="action-secondary" :disabled="photoTesting" @click="verifyPhotoStorage">{{ photoTesting ? 'Testing…' : 'Test storage connection' }}</button>
        <p v-if="photoTestMessage" role="status">{{ photoTestMessage }}</p>
      </section>

      <!-- Disaster Recovery & Automated Backup Health Card -->
      <section v-if="can('canEditSettings')" class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 space-y-3.5 shadow-sm">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2.5">

            <div>
              <h3 class="text-sm font-bold text-slate-900 dark:text-white">Disaster Recovery & Backup Health</h3>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">Automated integrity checks on database dump archives</p>
            </div>
          </div>
          <span v-if="backupHealth?.healthy" class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
            Archive authenticated
          </span>
        </div>

        <div v-if="backupHealth?.healthy" class="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-center">
          <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div class="text-[10px] font-bold text-slate-400 uppercase">Total Records</div>
            <div class="text-sm font-black text-slate-900 dark:text-white mt-0.5">{{ backupHealth.totalRecords }} docs</div>
          </div>
          <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div class="text-[10px] font-bold text-slate-400 uppercase">Collections</div>
            <div class="text-sm font-black text-slate-900 dark:text-white mt-0.5">{{ backupHealth.collectionsCount }} tracked</div>
          </div>
          <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div class="text-[10px] font-bold text-slate-400 uppercase">Archive Size</div>
            <div class="text-sm font-black text-slate-900 dark:text-white mt-0.5">{{ backupHealth.archiveSizeKb }} KB</div>
          </div>
          <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div class="text-[10px] font-bold text-slate-400 uppercase">Integrity</div>
            <div class="text-sm font-black text-emerald-600 dark:text-emerald-400 mt-0.5">Authenticated</div>
          </div>
        </div>

        <div class="flex flex-col sm:flex-row items-center justify-between gap-2 pt-1">
          <div class="text-[11px] text-slate-500 dark:text-slate-400 min-w-0 max-w-full break-words">
            <span v-if="backupHealth?.healthy">Archive: <code class="font-mono text-[10px]">{{ backupHealth.archiveName }}</code></span>
            <span v-else>No verified local archive. Check the encrypted backup workflow.</span>
          </div>
          <button
            type="button"
            @click="runBackupVerificationAction"
            :disabled="backupVerifying"
            class="w-full sm:w-auto px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-1.5 transition-all"
          >
            <span v-if="backupVerifying">⏳ Inspecting Archive...</span>
            <span v-else> Verify backup integrity</span>
          </button>
        </div>
      </section>

      <!-- Authorized Leaders & User Management Section -->
      <!-- Authorized Leaders & User Access Control (RBAC & CRUD) Section -->
      <section id="access-settings" v-if="can('canManageUsers')" class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 space-y-4 shadow-sm">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h3 class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">

              <span>Authorized Leaders & Access Control</span>
            </h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Full RBAC, granular CRUD permissions & Telegram account management</p>
          </div>
          <div class="flex items-center gap-2">
            <button @click="openAddUserModal()" class="btn-brand px-3 py-1.5 rounded-xl font-bold text-xs shadow-sm flex items-center gap-1">

              <span>Add Leader</span>
            </button>
            <button @click="openInviteModal()" :disabled="generatingInvite" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center gap-1 border border-slate-200 dark:border-slate-700">

              <span>Invite Link</span>
            </button>
          </div>
        </div>

        <!-- Filter Tabs & Quick Search -->
        <div class="flex flex-col sm:flex-row gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/60">
          <div class="flex items-center gap-1 text-[11px] font-bold overflow-x-auto pb-1 sm:pb-0">
            <button @click="userFilter = 'all'" :class="['px-2.5 py-1 rounded-lg transition-shadow', userFilter === 'all' ? 'bg-indigo-600 text-white font-bold shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400']">
              All ({{ authorizedUsers.length }})
            </button>
            <button @click="userFilter = 'active'" :class="['px-2.5 py-1 rounded-lg transition-shadow', userFilter === 'active' ? 'bg-emerald-600 text-white font-bold shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400']">
              Active ({{ activeUsersCount }})
            </button>
            <button @click="userFilter = 'pending'" :class="['px-2.5 py-1 rounded-lg transition-shadow', userFilter === 'pending' ? 'bg-sky-700 text-white font-bold shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400']">
              Pending ({{ pendingUsersCount }})
            </button>
            <button @click="userFilter = 'suspended'" :class="['px-2.5 py-1 rounded-lg transition-shadow', userFilter === 'suspended' ? 'bg-amber-800 text-white font-bold shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400']">
              Suspended ({{ suspendedUsersCount }})
            </button>
          </div>
          <div class="flex-1">
            <input v-model="userSearch" aria-label="Search authorized users" type="text" placeholder="Search by name, @username, or ID..." class="w-full text-xs px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500" />
          </div>
        </div>

        <!-- Super administrator Pinned Owner Card -->
        <div v-if="superAdminId" class="p-3 rounded-xl bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/20 border border-amber-200/80 dark:border-amber-800/50 flex items-center justify-between text-xs shadow-sm">
          <div class="flex items-center gap-2.5">

            <div>
              <div class="flex items-center gap-2">
                <span class="font-extrabold text-slate-900 dark:text-white">Primary Super administrator</span>
                <span class="px-1.5 py-0.5 rounded-md bg-amber-500 text-white text-[9px] font-extrabold uppercase">Owner</span>
              </div>
              <div class="text-[10px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                ID: {{ superAdminId }} • Root access across all systems
              </div>
            </div>
          </div>
          <span class="text-[10px] font-bold text-amber-700 dark:text-amber-400 px-2 py-1 rounded-lg bg-white/70 dark:bg-slate-900/60 border border-amber-200 dark:border-amber-900">
            Unrestricted
          </span>
        </div>

        <!-- Active Invite Link Banner (if generated) -->
        <div v-if="activeInviteUrl" class="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 space-y-2">
          <div class="text-xs font-bold text-indigo-900 dark:text-indigo-200 flex items-center justify-between">
            <span class="flex items-center gap-1.5">

              <span>Active One-Click Invite Link:</span>
            </span>
            <button @click="activeInviteUrl = ''" class="text-slate-400 hover:text-slate-600 text-xs font-bold">Clear</button>
          </div>
          <div class="p-2 rounded-lg bg-white dark:bg-slate-900 font-mono text-[11px] text-slate-700 dark:text-slate-300 break-all select-all border border-indigo-100 dark:border-indigo-900">
            {{ activeInviteUrl }}
          </div>
          <div class="flex gap-2">
            <button @click="copyInviteLink" class="flex-1 py-1.5 rounded-lg bg-indigo-600 text-white font-bold text-xs shadow-sm hover:bg-indigo-700 transition-colors">
               Copy Link
            </button>
            <button @click="shareInviteWhatsApp" class="flex-1 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-xs shadow-sm hover:bg-emerald-700 transition-colors">
               Share on WhatsApp
            </button>
          </div>
          <p class="text-[10px] text-indigo-700 dark:text-indigo-300"> When recipient taps this link and presses Start, their access is activated instantly with assigned permissions!</p>
        </div>

        <!-- Authorized Users Roster (CRUD List) -->
        <div v-if="filteredAuthorizedUsers && filteredAuthorizedUsers.length > 0" class="space-y-2 pt-1">
          <div v-for="u in filteredAuthorizedUsers" :key="u._id" class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/40 space-y-2">
            <!-- User Header Row -->
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-start gap-2.5">
                <div class="w-8 h-8 rounded-xl font-bold text-white text-xs flex items-center justify-center flex-shrink-0 mt-0.5" :style="avatarStyle(u.name)">
                  {{ getInitials(u.name) }}
                </div>
                <div>
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="font-bold text-slate-900 dark:text-white text-xs">{{ u.name }}</span>
                    <a v-if="u.username" :href="'https://t.me/' + u.username" target="_blank" class="text-indigo-600 dark:text-indigo-400 font-medium text-[11px] hover:underline">@{{ u.username }}</a>

                    <!-- Role Pill -->
                    <span :class="['px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase',
                      u.role === 'admin' ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300' :
                      u.role === 'pastor' ? 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300' :
                      u.role === 'staff' ? 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300' :
                      'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300']">
                      {{ u.role === 'superadmin' ? 'Super administrator' : u.role === 'admin' ? ' Admin' : u.role === 'pastor' ? ' Pastor' : u.role === 'staff' ? ' Staff' : ' Volunteer' }}
                    </span>

                    <!-- Status Pill -->
                    <span :class="['px-1.5 py-0.5 rounded text-[9px] font-bold uppercase',
                      u.status === 'active' ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300' :
                      u.status === 'suspended' ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300' :
                      u.status === 'pending' ? 'bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300' :
                      'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300']">
                      {{ u.status }}
                    </span>
                  </div>

                  <div class="text-[10px] text-slate-400 font-mono mt-0.5">
                    ID: <code>{{ u.telegramId }}</code> <span v-if="u.addedBy">• Added by {{ u.addedBy }}</span>
                  </div>
                </div>
              </div>

              <!-- Quick CRUD Actions for User -->
              <div v-if="canManageAccount(u)" class="flex items-center gap-1">
                <!-- Pending Approval Buttons -->
                <button v-if="u.status === 'pending' && !u.telegramId.startsWith('pending_invite_')" @click="approveUserAction(u.telegramId, 'admin', u.name)" class="px-2 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[10px] hover:bg-emerald-700 shadow-sm" title="Approve as Co-Admin">
                   Approve
                </button>
                <button v-if="u.status === 'pending' && !u.telegramId.startsWith('pending_invite_')" @click="approveUserAction(u.telegramId, 'staff', u.name)" class="px-2 py-1 rounded-lg bg-blue-600 text-white font-bold text-[10px] hover:bg-blue-700 shadow-sm" title="Approve as Staff">
                   Staff
                </button>

                <!-- Edit Button -->
                <button v-if="!u.telegramId.startsWith('pending_invite_')" @click="openEditUserModal(u)" class="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-indigo-600 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs" title="Edit permissions & role">Edit</button>

                <!-- Toggle Active / Suspended Button -->
                <button v-if="u.status === 'active' || u.status === 'suspended'" @click="toggleUserStatusAction(u)" :class="['px-2 py-1 rounded-lg font-bold text-[10px] transition-colors', u.status === 'active' ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800' : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800']" :title="u.status === 'active' ? 'Suspend User Access' : 'Reactivate User'">
                  {{ u.status === 'active' ? '⏸ Suspend' : '▶ Activate' }}
                </button>

                <!-- Delete / Remove Button -->
                <button @click="deleteUserAction(u)" class="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-xs" title="Permanently delete user">Delete</button>
              </div>
            </div>

            <!-- Permissions Tags Preview -->
            <div class="flex flex-wrap gap-1 pt-1 border-t border-slate-200/50 dark:border-slate-700/30 text-[10px]">
              <span v-if="u.permissions?.canManageMembers" class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"> Members</span>
              <span v-if="u.permissions?.canDeleteMembers" class="px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 font-medium"> Del</span>
              <span v-if="u.permissions?.canSendGreetings" class="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 font-medium"> Wishes</span>
              <span v-if="u.permissions?.canManageTemplates" class="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 font-medium"> Templates</span>
              <span v-if="u.permissions?.canManageEvents" class="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 font-medium"> Events</span>
              <span v-if="u.permissions?.canManageTasks" class="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-medium"> Tasks</span>
              <span v-if="u.permissions?.canExportData" class="px-1.5 py-0.5 rounded bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 font-medium"> Export</span>
              <span v-if="u.permissions?.canManageUsers" class="px-1.5 py-0.5 rounded bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 font-semibold"> Users</span>
              <span v-if="u.notes" class="text-slate-400 italic ml-1">"{{ u.notes }}"</span>
            </div>
          </div>
        </div>

        <div v-else class="text-center py-6 text-xs text-slate-400 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
          <p class="font-semibold">No leaders found matching filter.</p>
          <p class="text-[11px] mt-1">Tap <b>Add Leader</b> to register directly or <b>Invite Link</b> to generate an onboarding URL.</p>
        </div>
      </section>
    </main>
</template>
