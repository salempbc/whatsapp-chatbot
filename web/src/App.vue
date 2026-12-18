<template>
  <div v-cloak class="app-root">
    <WorkspaceShell v-if="authenticated" :page="currentTab" :items="availablePages" :user="currentUser" :dark="isDark" :offline="isOfflineMode" @navigate="navigatePage" @theme="toggleTheme" @search="openCommandPalette" @logout="logoutStandalone">

    <!-- Toast Pill Notification -->
    <transition name="fade">
      <div v-if="toastMessage" class="toast-pill" role="status" aria-live="polite">
        <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
        <span>{{ toastMessage }}</span>
      </div>
    </transition>


    <!-- Global Non-Intrusive Connection / Error Alert Banner -->
    <transition name="fade">
      <div v-if="dataLoadError" class="mb-3 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex items-center justify-between shadow-sm">
        <div class="flex items-center gap-2 min-w-0">

          <span class="truncate">{{ dataLoadError }}</span>
        </div>
        <div class="flex items-center gap-1.5 flex-shrink-0 ml-2">
          <button @click="loadData" class="px-2.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold transition-colors shadow-sm"> Retry</button>
          <button @click="dataLoadError = ''" class="px-2 py-1 text-slate-400 hover:text-slate-600 dark:hover:text-white text-xs">Clear</button>
        </div>
      </div>
    </transition>

    <div v-if="loading" class="workspace-loading" role="status"><span class="loading-spinner"></span> Loading workspace information…</div>
    <TodayPage v-if="currentTab === 'today' && !loading && !dataLoadError" :context="featureContext" />
    <!-- ========================================== -->
    <!-- TAB 1: MEMBERS ROSTER & FAMILY EXPLORER   -->
    <!-- ========================================== -->
    <MembersPage v-if="currentTab === 'members' && !loading" :context="featureContext" />

    <!-- ========================================== -->
    <!-- TAB 2: UPCOMING CELEBRATIONS & CALENDAR    -->
    <!-- ========================================== -->
    <UpcomingPage v-if="currentTab === 'upcoming' && !loading" :context="featureContext" />

    <!-- ========================================== -->
    <!-- TAB 3: TEMPLATES STUDIO                    -->
    <!-- ========================================== -->
    <TemplatesPage v-if="currentTab === 'templates' && !loading" :context="featureContext" />

    <!-- ========================================== -->
    <!-- TAB: CHURCH EVENTS & CALENDAR              -->
    <!-- ========================================== -->
    <EventsPage v-if="currentTab === 'events' && !loading" :context="featureContext" />

    <!-- ========================================== -->
    <!-- TAB: ADMINISTRATIVE TASKS & FOLLOW-UPS     -->
    <!-- ========================================== -->
    <TasksPage v-if="currentTab === 'tasks' && !loading" :context="featureContext" />

    <!-- ========================================== -->
    <!-- TAB: CHURCH REPORTS & DATA QUALITY AUDIT   -->
    <!-- ========================================== -->
    <AnalyticsPage v-if="currentTab === 'analytics' && !loading" :context="featureContext" />

    <!-- ========================================== -->
    <!-- TAB 4: SYSTEM SETTINGS & DEV TOOLS         -->
    <!-- ========================================== -->
    <SettingsPage v-if="currentTab === 'settings' && !loading" :context="featureContext" />

    <!-- ========================================== -->
    <!-- MODAL 1: LIVE WISH PREVIEW & SENDER       -->
    <!-- ========================================== -->
    <transition name="fade">
      <div v-if="wishModal.open" class="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-end md:items-center justify-center p-0 md:p-4">
        <div class="w-full max-w-md max-h-[92vh] overflow-y-auto p-5 rounded-t-3xl md:rounded-3xl bg-white dark:bg-surface-dark border-t md:border border-slate-200 dark:border-slate-800 space-y-4 shadow-2xl transition-all duration-300" role="dialog" aria-modal="true" aria-label="Greeting preview" v-dialog="() => wishModal.open = false" @click.stop>

          <div class="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
            <div class="flex items-center gap-2">

              <h3 class="font-bold text-slate-900 dark:text-white text-base">Greeting preview</h3>
            </div>
            <div class="flex items-center gap-2">
              <button @click="wishModal.open = false" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold hover:bg-slate-200 flex items-center justify-center"><span aria-hidden="true">×</span><span class="sr-only">Close</span></button>
            </div>
          </div>

          <div v-if="wishModal.loading" class="text-center py-10 space-y-2">
            <div class="animate-spin text-2xl">⏳</div>
            <p class="text-sm text-slate-500 dark:text-slate-400 font-semibold">Preparing greeting…</p>
          </div>

          <div v-else class="space-y-3">

            <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-2">
              <div class="flex items-center gap-2.5 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div class="w-8 h-8 rounded-xl font-bold text-white text-xs flex items-center justify-center flex-shrink-0" :style="avatarStyle(wishModal.member?.name)">
                  {{ getInitials(wishModal.member?.name) }}
                </div>
                <div>
                  <div class="font-bold text-slate-900 dark:text-white text-xs">{{ wishModal.member?.name }}</div>
                  <div class="text-[10px] text-slate-400">Review and edit message</div>
                </div>
              </div>
              <textarea aria-label="Greeting text" v-model="wishModal.text" rows="6" class="w-full text-xs text-slate-800 dark:text-slate-200 leading-relaxed font-sans bg-transparent resize-none focus:outline-none"></textarea>
            </div>

            <div v-if="wishModal.photo && wishModal.member?._id" class="portrait-preview">
              <img :src="photoUrl(wishModal.member._id)+'?purpose=greeting'" alt="Member portrait" />
              <a :href="photoUrl(wishModal.member._id)+'?purpose=greeting'" download class="action-secondary">Download photo</a>
            </div>
            <!-- WhatsApp Status Poster Preview -->
            <div v-if="wishModal.cardDataUrl" class="rounded-2xl overflow-hidden border border-amber-500/40 shadow-xl relative bg-slate-950 p-1">
              <img :src="wishModal.cardDataUrl" class="w-full max-h-56 object-contain rounded-xl" alt="Celebration Card Poster" />
              <button @click="downloadStatusCardAction" class="w-full mt-1.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shadow flex items-center justify-center gap-1.5 transition-transform active:scale-98">
                <span> Download poster (PNG)</span>
              </button>
            </div>

            <div class="flex flex-col gap-2 pt-1">
              <div class="grid grid-cols-2 gap-2">
                <button @click="openWhatsAppWish" class="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md flex items-center justify-center gap-1.5 transition-all">
                  <span> Open WhatsApp</span>
                </button>
                <button @click="generateStatusCardAction" :disabled="wishModal.cardGenerating" class="py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold text-xs shadow-md flex items-center justify-center gap-1.5 transition-all disabled:opacity-50">
                  <span v-if="wishModal.cardGenerating" class="animate-spin text-xs">⏳</span>
                  <span v-else></span>
                  <span>{{ wishModal.cardDataUrl ? 'Regenerate poster' : 'Create poster' }}</span>
                </button>
              </div>

              <div class="flex gap-2">
                <button type="button" @click="regenerateWish()" class="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-bold text-xs border border-slate-200 dark:border-slate-700 flex items-center gap-1.5">

                  <span>Regenerate text</span>
                </button>
                <button @click="copyWishToClipboard" class="btn-brand flex-1 py-2.5 text-xs font-bold shadow-md flex items-center justify-center gap-1.5">
                  <span> Copy text</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </transition>

    <!-- ========================================== -->
    <!-- MODAL 2: BULK CSV SPREADSHEET IMPORT       -->
    <!-- ========================================== -->
    <transition name="fade">
      <div v-if="importModal.open" class="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-end md:items-center justify-center p-0 md:p-4">
        <div class="w-full max-w-md p-5 rounded-t-3xl md:rounded-3xl bg-white dark:bg-surface-dark border-t md:border border-slate-200 dark:border-slate-800 space-y-4 shadow-2xl transition-all duration-300" role="dialog" aria-modal="true" aria-label="Import members" v-dialog="() => importModal.open = false" @click.stop>

          <div class="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
            <div class="flex items-center gap-2">

              <h3 class="font-bold text-slate-900 dark:text-white text-base">Import members</h3>
            </div>
            <button @click="importModal.open = false" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold hover:bg-slate-200 flex items-center justify-center"><span aria-hidden="true">×</span><span class="sr-only">Close</span></button>
          </div>

          <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Upload your Church Excel or CSV file. Supported headers: <code>name, gender, role, dob, weddingDate, familyName, spouseName</code>.
          </p>

          <input type="file" accept=".csv" @change="parseCSVFile" class="block w-full text-xs text-slate-500 dark:text-slate-400 file:mr-3 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-indigo-50 dark:file:bg-indigo-950 file:text-indigo-700 dark:file:text-indigo-300 hover:file:bg-indigo-100 cursor-pointer" />

          <div v-if="importModal.parsedMembers.length > 0" class="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 space-y-1">
            <div class="text-xs font-bold text-emerald-700 dark:text-emerald-300"> {{ importModal.parsedMembers.length }} Members Ready to Import</div>
            <div class="text-[11px] text-emerald-600 dark:text-emerald-400 truncate">Sample: {{ importModal.parsedMembers[0]?.name }} ({{ importModal.parsedMembers[0]?.gender }})</div>
          </div>

          <div v-if="importModal.error" class="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-600 dark:text-rose-400 font-semibold">
            {{ importModal.error }}
          </div>

          <button @click="executeBulkImport" :disabled="!importModal.parsedMembers.length || importModal.importing" class="btn-brand w-full py-3.5 text-xs font-bold shadow-md">
            <span v-if="importModal.importing">⏳ Importing Members...</span>
            <span v-else> Import ({{ importModal.parsedMembers.length }} Members)</span>
          </button>
        </div>
      </div>
    </transition>

    <!-- ========================================== -->
    <!-- MODAL 3: CHURCH EVENT FORM MODAL           -->
    <!-- ========================================== -->
    <transition name="fade">
      <div v-if="eventModalOpen" class="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-end md:items-center justify-center p-0 md:p-4">
        <div class="w-full max-w-md p-5 rounded-t-3xl md:rounded-3xl bg-white dark:bg-surface-dark border-t md:border border-slate-200 dark:border-slate-800 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto transition-all duration-300" role="dialog" aria-modal="true" aria-label="Church event" v-dialog="() => eventModalOpen = false" @click.stop>

          <div class="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
            <div class="flex items-center gap-2">

              <h3 class="font-bold text-slate-900 dark:text-white text-base">{{ eventForm._id ? 'Edit Church Event' : 'Add Church Event' }}</h3>
            </div>
            <button @click="eventModalOpen = false" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold hover:bg-slate-200 flex items-center justify-center"><span aria-hidden="true">×</span><span class="sr-only">Close</span></button>
          </div>

          <div class="space-y-3">
            <div>
              <label for="app-eventForm-title" class="text-xs font-bold text-slate-700 dark:text-slate-300">Event Title *</label>
              <input id="app-eventForm-title" type="text" v-model="eventForm.title" placeholder="e.g. Sunday Worship & Lord's Supper" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label for="app-eventForm-category" class="text-xs font-bold text-slate-700 dark:text-slate-300">Category</label>
                <select id="app-eventForm-category" v-model="eventForm.category" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none">
                  <option value="worship_service">Worship Service</option>
                  <option value="prayer_meeting">Prayer Meeting</option>
                  <option value="fellowship">Fellowship</option>
                  <option value="special_service">Special Service</option>
                  <option value="meeting">Admin Meeting</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label for="app-eventForm-status" class="text-xs font-bold text-slate-700 dark:text-slate-300">Status</label>
                <select id="app-eventForm-status" v-model="eventForm.status" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none">
                  <option value="scheduled">Scheduled</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label for="app-eventForm-startDate" class="text-xs font-bold text-slate-700 dark:text-slate-300">Date *</label>
                <input id="app-eventForm-startDate" type="date" v-model="eventForm.startDate" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
              </div>
              <div>
                <label for="app-eventForm-startTime" class="text-xs font-bold text-slate-700 dark:text-slate-300">Time</label>
                <input id="app-eventForm-startTime" type="time" v-model="eventForm.startTime" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
              </div>
            </div>

            <div>
              <label for="app-eventForm-venue" class="text-xs font-bold text-slate-700 dark:text-slate-300">Venue / Location</label>
              <input id="app-eventForm-venue" type="text" v-model="eventForm.venue" placeholder="SPBC Church Hall" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
            </div>

            <div>
              <label for="app-eventForm-description" class="text-xs font-bold text-slate-700 dark:text-slate-300">Description / Details</label>
              <textarea id="app-eventForm-description" v-model="eventForm.description" rows="2" placeholder="Sermon text, speaker, choir info..." class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none"></textarea>
            </div>

            <div class="flex gap-2 pt-2">
              <button @click="saveEvent" :disabled="saving" class="btn-brand flex-1 py-3 text-xs font-bold shadow-md">
                <span v-if="saving">Saving...</span>
                <span v-else> Save Event</span>
              </button>
              <button v-if="eventForm._id" @click="deleteEvent(eventForm._id); eventModalOpen = false" class="px-3 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 font-bold hover:bg-rose-100 text-xs border border-rose-200 dark:border-rose-800">
                 Delete
              </button>
            </div>
          </div>
        </div>
      </div>
    </transition>

    <!-- ========================================== -->
    <!-- MODAL 4: TASK FORM MODAL                   -->
    <!-- ========================================== -->
    <transition name="fade">
      <div v-if="taskModalOpen" class="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-end md:items-center justify-center p-0 md:p-4">
        <div class="w-full max-w-lg p-5 rounded-t-3xl md:rounded-3xl bg-white dark:bg-surface-dark border-t md:border border-slate-200 dark:border-slate-800 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto transition-all duration-300" role="dialog" aria-modal="true" aria-label="Church task" v-dialog="() => taskModalOpen = false" @click.stop>

          <div class="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
            <div class="flex items-center gap-2">

              <h3 class="font-bold text-slate-900 dark:text-white text-base">{{ taskForm._id ? 'Edit Church Task' : 'Add Church Task' }}</h3>
            </div>
            <button @click="taskModalOpen = false" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold hover:bg-slate-200 flex items-center justify-center"><span aria-hidden="true">×</span><span class="sr-only">Close</span></button>
          </div>

          <div class="space-y-3.5 text-xs">
            <!-- Title -->
            <div>
              <label for="app-taskForm-title" class="font-bold text-slate-700 dark:text-slate-300">Task Title *</label>
              <input id="app-taskForm-title" type="text" v-model="taskForm.title" placeholder="e.g. Hospital visitation for Elder Thomas" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>

            <!-- Description -->
            <div>
              <label for="app-taskForm-description" class="font-bold text-slate-700 dark:text-slate-300">Description / Details</label>
              <textarea id="app-taskForm-description" v-model="taskForm.description" rows="2" placeholder="Full details, pastoral prayer items, agenda..." class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"></textarea>
            </div>

            <!-- Category & Priority -->
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label for="app-taskForm-category" class="font-bold text-slate-700 dark:text-slate-300">Category</label>
                <select id="app-taskForm-category" v-model="taskForm.category" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none">
                  <option value="pastoral_care">Pastoral Care</option>
                  <option value="event_prep">Event Prep</option>
                  <option value="admin">Administration</option>
                  <option value="facility">Facility / Sound</option>
                  <option value="follow_up">Member Follow-up</option>
                  <option value="general">General</option>
                </select>
              </div>
              <div>
                <label for="app-taskForm-priority" class="font-bold text-slate-700 dark:text-slate-300">Priority</label>
                <select id="app-taskForm-priority" v-model="taskForm.priority" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none">
                  <option value="low"> Low</option>
                  <option value="medium"> Medium</option>
                  <option value="high"> High</option>
                  <option value="urgent"> Urgent</option>
                </select>
              </div>
            </div>

            <!-- Due Date & Due Time -->
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label for="app-taskForm-dueDate" class="font-bold text-slate-700 dark:text-slate-300">Due Date</label>
                <input id="app-taskForm-dueDate" type="date" v-model="taskForm.dueDate" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none" />
              </div>
              <div>
                <label for="app-taskForm-dueTime" class="font-bold text-slate-700 dark:text-slate-300">Due Time</label>
                <input id="app-taskForm-dueTime" type="time" v-model="taskForm.dueTime" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none" />
              </div>
            </div>

            <!-- Assignee & Estimated Time -->
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label for="app-taskForm-assignee" class="font-bold text-slate-700 dark:text-slate-300">Assignee</label>
                <input id="app-taskForm-assignee" type="text" v-model="taskForm.assignee" placeholder="e.g. Pastor / Deacon" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none" />
              </div>
              <div>
                <label for="app-taskForm-estimatedTime" class="font-bold text-slate-700 dark:text-slate-300">Estimated Time (mins)</label>
                <input id="app-taskForm-estimatedTime" type="number" v-model="taskForm.estimatedTime" placeholder="e.g. 60 (1 hour)" min="0" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none" />
              </div>
            </div>

            <!-- Status & Recurring -->
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label for="app-taskForm-status" class="font-bold text-slate-700 dark:text-slate-300">Status</label>
                <select id="app-taskForm-status" v-model="taskForm.status" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none">
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="waiting">Waiting</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div>
                <label for="app-taskForm-recurring" class="font-bold text-slate-700 dark:text-slate-300">Recurring</label>
                <select id="app-taskForm-recurring" v-model="taskForm.recurring" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none">
                  <option value="none">None</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
            </div>

            <!-- Pin To Top Checkbox -->
            <label class="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 cursor-pointer">
              <input type="checkbox" v-model="taskForm.pinned" class="w-4 h-4 rounded text-amber-600 border-slate-300 dark:border-slate-600 focus:ring-amber-500 cursor-pointer" />
              <span class="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">

                <span>Pin this task to top of dashboard</span>
              </span>
            </label>

            <!-- Tags Manager -->
            <div>
              <label class="font-bold text-slate-700 dark:text-slate-300">Tags</label>
              <div class="flex items-center gap-2 mt-1">
                <input
                  type="text"
                  v-model="taskForm.tagInput"
                  @keyup.enter.prevent="addTagToForm"
                  placeholder="Type tag and press Enter (e.g. youth, visitation)..."
                  class="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none"
                />
                <button type="button" @click="addTagToForm" class="px-2.5 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs hover:bg-slate-300">
                  + Add
                </button>
              </div>
              <div v-if="taskForm.tags && taskForm.tags.length > 0" class="flex flex-wrap items-center gap-1.5 mt-2">
                <span v-for="tag in taskForm.tags" :key="tag" class="px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 text-[11px] font-semibold flex items-center gap-1">
                  <span>#{{ tag }}</span>
                  <button type="button" @click="removeTagFromForm(tag)" class="text-indigo-400 hover:text-indigo-600 font-bold ml-0.5">Remove</button>
                </span>
              </div>
            </div>

            <!-- Subtasks Manager -->
            <div>
              <label class="font-bold text-slate-700 dark:text-slate-300">Checklist Subtasks</label>
              <div class="flex items-center gap-2 mt-1">
                <input
                  type="text"
                  v-model="taskForm.subtaskInput"
                  @keyup.enter.prevent="addSubtaskToForm"
                  placeholder="Add step and press Enter..."
                  class="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none"
                />
                <button type="button" @click="addSubtaskToForm" class="px-2.5 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs hover:bg-slate-300">
                  + Add
                </button>
              </div>
              <div v-if="taskForm.subtasks && taskForm.subtasks.length > 0" class="space-y-1 mt-2">
                <div v-for="(sub, idx) in taskForm.subtasks" :key="idx" class="flex items-center justify-between gap-2 p-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-xs">
                  <span class="truncate text-slate-800 dark:text-slate-200">▫ {{ sub.text }}</span>
                  <button type="button" @click="removeSubtaskFromForm(idx)" class="text-slate-400 hover:text-rose-500 font-bold px-1">Remove</button>
                </div>
              </div>
            </div>

            <div class="flex gap-2 pt-2">
              <button @click="saveTask" :disabled="saving" class="btn-brand flex-1 py-3 text-xs font-bold shadow-md">
                <span v-if="saving">Saving...</span>
                <span v-else> Save Task</span>
              </button>
              <button v-if="taskForm._id" @click="deleteTask(taskForm._id); taskModalOpen = false" class="px-3 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 font-bold hover:bg-rose-100 text-xs border border-rose-200 dark:border-rose-800">
                 Delete
              </button>
            </div>
          </div>
        </div>
      </div>
    </transition>

    <!-- ========================================== -->
    <!-- MODAL 5: ADD / EDIT LEADER & ACCESS CONTROL -->
    <!-- ========================================== -->
    <transition name="fade">
      <div v-if="userModalOpen" class="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-end md:items-center justify-center p-0 md:p-4 overflow-y-auto">
        <div class="w-full max-w-lg p-5 rounded-t-3xl md:rounded-3xl bg-white dark:bg-surface-dark border-t md:border border-slate-200 dark:border-slate-800 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto transition-all duration-300 my-0 md:my-8" role="dialog" aria-modal="true" aria-label="User access" v-dialog="() => userModalOpen = false" @click.stop>

          <div class="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
            <div class="flex items-center gap-2">

              <h3 class="font-bold text-slate-900 dark:text-white text-base">
                {{ isEditingUser ? 'Edit Leader & Access Control' : 'Add Authorized Leader' }}
              </h3>
            </div>
            <button @click="userModalOpen = false" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold hover:bg-slate-200 flex items-center justify-center"><span aria-hidden="true">×</span><span class="sr-only">Close</span></button>
          </div>

          <div class="space-y-3.5 text-xs">
            <!-- Telegram ID -->
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Telegram User ID <span class="text-rose-500">*</span></label>
              <input v-model="userForm.telegramId" :disabled="isEditingUser" type="text" placeholder="Numeric ID, e.g. 123456789" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-indigo-500 disabled:opacity-60" />
              <p class="text-[10px] text-slate-400 mt-1"> Ask user to forward any message to @userinfobot or @raw_data_bot on Telegram to get their numeric ID.</p>
            </div>

            <!-- Full Name & Username -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Full Name <span class="text-rose-500">*</span></label>
                <input v-model="userForm.name" type="text" placeholder="e.g. Pastor Paul" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500" />
              </div>
              <div>
                <label for="app-userForm-username" class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Telegram @Username (Optional)</label>
                <input id="app-userForm-username" v-model="userForm.username" type="text" placeholder="e.g. paul_pastor" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500" />
              </div>
            </div>

            <!-- Role & Status -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label for="app-userForm-role" class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Church Role</label>
                <select id="app-userForm-role" v-model="userForm.role" @change="onUserRoleChange" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 font-semibold">
                  <option value="admin"> Co-Admin (Full Administrative)</option>
                  <option value="pastor"> Pastor (Pastoral Care & Roster)</option>
                  <option value="staff"> Staff (Daily Operations)</option>
                  <option value="volunteer"> Volunteer (Greetings & View)</option>
                </select>
              </div>
              <div>
                <label for="app-userForm-status" class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Status</label>
                <select id="app-userForm-status" v-model="userForm.status" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 font-semibold">
                  <option value="active">Active (Full Bot Access)</option>
                  <option value="suspended">Suspended (Access Temporarily Paused)</option>
                  <option value="pending">Pending Approval</option>
                </select>
              </div>
            </div>

            <!-- Granular Permissions Grid -->
            <div>
              <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center justify-between">
                <span>Granular Access Permissions (RBAC)</span>
                <span class="text-[10px] text-slate-400 font-normal">Auto-preset by role; customized below</span>
              </label>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <label class="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  <input type="checkbox" v-model="userForm.permissions.canManageMembers" class="rounded text-indigo-600 w-4 h-4" />
                  <div>
                    <div class="font-bold text-slate-800 dark:text-slate-200"> Manage Members</div>
                    <div class="text-[10px] text-slate-400">View, add, edit roster</div>
                  </div>
                </label>
                <label class="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  <input type="checkbox" v-model="userForm.permissions.canDeleteMembers" class="rounded text-indigo-600 w-4 h-4" />
                  <div>
                    <div class="font-bold text-rose-600 dark:text-rose-400"> Delete Members</div>
                    <div class="text-[10px] text-slate-400">Archive, delete & merge</div>
                  </div>
                </label>
                <label class="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  <input type="checkbox" v-model="userForm.permissions.canSendGreetings" class="rounded text-indigo-600 w-4 h-4" />
                  <div>
                    <div class="font-bold text-slate-800 dark:text-slate-200"> Send Greetings</div>
                    <div class="text-[10px] text-slate-400">Wishes & broadcasts</div>
                  </div>
                </label>
                <label class="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  <input type="checkbox" v-model="userForm.permissions.canManageTemplates" class="rounded text-indigo-600 w-4 h-4" />
                  <div>
                    <div class="font-bold text-slate-800 dark:text-slate-200"> Templates</div>
                    <div class="text-[10px] text-slate-400">Edit greeting texts</div>
                  </div>
                </label>
                <label class="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  <input type="checkbox" v-model="userForm.permissions.canManageEvents" class="rounded text-indigo-600 w-4 h-4" />
                  <div>
                    <div class="font-bold text-slate-800 dark:text-slate-200"> Church Events</div>
                    <div class="text-[10px] text-slate-400">Calendar scheduling</div>
                  </div>
                </label>
                <label class="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  <input type="checkbox" v-model="userForm.permissions.canManageTasks" class="rounded text-indigo-600 w-4 h-4" />
                  <div>
                    <div class="font-bold text-slate-800 dark:text-slate-200"> Pastoral Tasks</div>
                    <div class="text-[10px] text-slate-400">Create & complete tasks</div>
                  </div>
                </label>
                <label class="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  <input type="checkbox" v-model="userForm.permissions.canExportData" class="rounded text-indigo-600 w-4 h-4" />
                  <div>
                    <div class="font-bold text-slate-800 dark:text-slate-200"> Export Data</div>
                    <div class="text-[10px] text-slate-400">Download CSV & ICS</div>
                  </div>
                </label>
                <label class="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  <input type="checkbox" v-model="userForm.permissions.canManageUsers" class="rounded text-indigo-600 w-4 h-4" />
                  <div>
                    <div class="font-bold text-red-600 dark:text-red-400"> User Management</div>
                    <div class="text-[10px] text-slate-400">Add/edit other leaders</div>
                  </div>
                </label>
                <label class="flex items-center justify-between gap-2"><span>View reports</span><input type="checkbox" v-model="userForm.permissions.canViewAnalytics" :disabled="!can('canViewAnalytics')" /></label>
                <label class="flex items-center justify-between gap-2"><span>Edit settings</span><input type="checkbox" v-model="userForm.permissions.canEditSettings" :disabled="!can('canEditSettings')" /></label>
              </div>
            </div>

            <!-- Notes -->
            <div>
              <label for="app-userForm-notes" class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Administrative Notes (Optional)</label>
              <input id="app-userForm-notes" v-model="userForm.notes" type="text" placeholder="e.g. Media Team Lead, Youth Coordinator" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500" />
            </div>

            <!-- Submit Buttons -->
            <div class="flex items-center gap-2 pt-2">
              <button @click="userModalOpen = false" type="button" class="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-200">
                Cancel
              </button>
              <button @click="saveUserAction" :disabled="userSaving" type="button" class="btn-brand flex-1 py-2.5 rounded-xl font-bold shadow-md">
                <span v-if="userSaving">Saving...</span>
                <span v-else-if="isEditingUser">Save Changes</span>
                <span v-else>Create Leader</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </transition>

    <!-- ========================================== -->
    <!-- MODAL 6: CONFIGURE & GENERATE INVITE LINK -->
    <!-- ========================================== -->
    <transition name="fade">
      <div v-if="inviteModalOpen" class="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-end md:items-center justify-center p-0 md:p-4 overflow-y-auto">
        <div class="w-full max-w-md p-5 rounded-t-3xl md:rounded-3xl bg-white dark:bg-surface-dark border-t md:border border-slate-200 dark:border-slate-800 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto transition-all duration-300 my-0 md:my-8" role="dialog" aria-modal="true" aria-label="Invitation" v-dialog="() => inviteModalOpen = false" @click.stop>

          <div class="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
            <div class="flex items-center gap-2">

              <h3 class="font-bold text-slate-900 dark:text-white text-base">Generate 1-Click Invite Link</h3>
            </div>
            <button @click="inviteModalOpen = false" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold hover:bg-slate-200 flex items-center justify-center"><span aria-hidden="true">×</span><span class="sr-only">Close</span></button>
          </div>

          <div class="space-y-3.5 text-xs">
            <p class="text-slate-500 dark:text-slate-400">
              The recipient can tap this link in WhatsApp or Telegram and will be automatically registered with the selected role upon tapping Start.
            </p>

            <div>
              <label for="app-inviteRole" class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Target Role</label>
              <select id="app-inviteRole" v-model="inviteRole" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-semibold">
                <option value="admin"> Co-Admin (Full Administrative)</option>
                <option value="pastor"> Pastor (Pastoral Care & Roster)</option>
                <option value="staff"> Church Staff (Daily Operations)</option>
                <option value="volunteer"> Volunteer (Greetings & View)</option>
              </select>
            </div>

            <div>
              <label for="app-inviteHours" class="block font-bold text-slate-700 dark:text-slate-300 mb-1">Link Expiration</label>
              <select id="app-inviteHours" v-model="inviteHours" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-semibold">
                <option :value="24">24 Hours (1 Day)</option>
                <option :value="48">48 Hours (2 Days)</option>
                <option :value="72">72 Hours (3 Days - Recommended)</option>
                <option :value="168">7 Days (1 Week)</option>
              </select>
            </div>

            <div class="flex items-center gap-2 pt-2">
              <button @click="inviteModalOpen = false" type="button" class="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-200">
                Cancel
              </button>
              <button @click="generateInviteLink(inviteRole, inviteHours)" :disabled="generatingInvite" type="button" class="btn-brand flex-1 py-2.5 rounded-xl font-bold shadow-md">
                <span v-if="generatingInvite">Generating...</span>
                <span v-else>Create Invite Link</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </transition>

    <!-- ========================================== -->
    <!-- FORMS: SPEED MEMBER REGISTRATION FORM      -->
    <!-- ========================================== -->
    <FastEntryPage v-if="currentTab === 'fastEntry' && !loading" :context="featureContext" />

    <!-- ========================================== -->
    <!-- FORMS: MEMBER PROFILE FORM                 -->
    <!-- ========================================== -->
    <MemberFormPage v-if="currentTab === 'memberForm' && !loading" :context="featureContext" />

    <!-- ========================================== -->
    <!-- FORMS: TEMPLATE FORM                       -->
    <!-- ========================================== -->
    <TemplateFormPage v-if="currentTab === 'templateForm' && !loading" :context="featureContext" />

    <!-- Role Options Datalist -->
    <datalist id="role-options">
      <option value="Pastor"></option>
      <option value="Associate Pastor"></option>
      <option value="Elder"></option>
      <option value="Deacon"></option>
      <option value="Treasurer"></option>
      <option value="Secretary"></option>
      <option value="Worship Leader"></option>
      <option value="Sunday School Teacher"></option>
      <option value="Member"></option>
    </datalist>

    <!-- ========================================== -->
    <!-- GLOBAL COMMAND PALETTE (Ctrl+K / ⌘K)        -->
    <!-- ========================================== -->
    <transition name="fade">
      <div v-if="commandPaletteOpen" class="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[120] flex items-start justify-center pt-12 md:pt-20 p-4" @click="closeCommandPalette">
        <div class="w-full max-w-lg bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh] transition-all" role="dialog" aria-modal="true" aria-label="Search workspace" v-dialog="closeCommandPalette" @click.stop>
          <!-- Input Bar -->
          <div class="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">

            <input
              id="command-palette-input" aria-label="Search workspace"
              v-model="commandPaletteQuery" maxlength="80" role="combobox" aria-autocomplete="list" aria-controls="workspace-results" aria-expanded="true" :aria-activedescendant="commandPaletteResults.length ? 'workspace-result-'+commandPaletteSelectedIndex : undefined"
              @keydown.down.prevent="navigateCommandPalette(1)"
              @keydown.up.prevent="navigateCommandPalette(-1)"
              @keydown.enter.prevent="commandPaletteResults[commandPaletteSelectedIndex] && executeCommandPaletteItem(commandPaletteResults[commandPaletteSelectedIndex])"
              type="text"
              placeholder="Search members, events, tasks, or type an action..."
              class="w-full bg-transparent text-sm font-semibold text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none"
            />
            <kbd class="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-[10px] font-bold text-slate-500 font-mono">ESC</kbd>
          </div>

          <!-- Results List -->
          <div id="workspace-results" role="listbox" aria-label="Search results" class="overflow-y-auto p-2 space-y-1 divide-y divide-slate-100 dark:divide-slate-800/40">
            <p v-if="workspaceSearchState==='loading'" role="status" class="muted p-2">Searching records…</p><p v-if="workspaceSearchState==='error'" role="status" class="muted p-2">Record search unavailable. Navigation still works.</p>
            <div v-if="commandPaletteResults.length === 0 && workspaceSearchState!=='loading'" class="py-8 text-center text-xs text-slate-400">
              No matching members, tasks, or actions found.
            </div>

            <div
              v-for="(item, idx) in commandPaletteResults"
              :key="item.id || idx" :id="'workspace-result-'+idx" role="option" :aria-selected="commandPaletteSelectedIndex===idx"
              @click="executeCommandPaletteItem(item)"
              @mouseenter="commandPaletteSelectedIndex = idx"
              class="flex items-center justify-between p-3 rounded-2xl cursor-pointer transition-colors text-xs"
              :class="commandPaletteSelectedIndex === idx ? 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-900 dark:text-indigo-200' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'"
            >
              <div class="flex items-center gap-2.5 min-w-0">
                <WorkspaceIcon :name="item.icon" />
                <div class="truncate">
                  <div class="font-bold text-slate-900 dark:text-white">{{ item.title }}</div>
                  <div class="text-[10px] text-slate-400 truncate">{{ item.subtitle }}</div>
                </div>
              </div>
              <span class="px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-500 flex-shrink-0">
                {{ item.category }}
              </span>
            </div>
          </div>

          <!-- Footer Hints -->
          <div class="px-4 py-2 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-400 flex items-center justify-between">
            <div class="flex items-center gap-3">
              <span>↑↓ Navigate</span>
              <span>↵ Open</span>
              <span>ESC Close</span>
            </div>
            <span>SPBC Quick Command</span>
          </div>
        </div>
      </div>
    </transition>

    </WorkspaceShell>
    <div v-if="!authenticated && !authModalOpen" class="auth-check" role="status">Checking your session…</div>
    <!-- Standalone Admin Authentication Modal -->
    <transition name="fade">
      <main v-if="authModalOpen" class="auth-screen">
        <aside class="auth-brand-panel"><span class="church-mark" aria-hidden="true"></span><h1>Salem Primitive Baptist Church</h1><p>Church administration</p></aside>
        <div class="auth-panel"><div class="auth-card space-y-5">

          <div>
            <h2 class="text-xl font-bold text-slate-900 dark:text-white">Sign in</h2>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Enter your administrator passcode to continue.
            </p>
          </div>
          <div class="space-y-2 text-left">
            <label for="admin-passcode" class="block text-sm font-semibold text-slate-700 dark:text-slate-300">Administrator passcode</label>
            <input
              id="admin-passcode" v-model="authInputKey"
              type="password"
              @keyup.enter="verifyAndSavePasscode"
              placeholder="Enter your passcode"
              autocomplete="current-password"
              class="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-indigo-500"
            />
            <p v-if="authError" role="alert" class="text-xs text-rose-500 font-semibold mt-1">{{ authError }}</p>
          </div>
          <button
            @click="verifyAndSavePasscode"
            :disabled="authVerifying || !authInputKey.trim()"
            class="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2"
          >
            <span v-if="authVerifying">Verifying...</span>
            <span v-else>Sign in</span>
          </button>
        </div></div>
      </main>
    </transition>


  </div>
</template>

<script>
import { ref, computed, onMounted, onUnmounted, watch, onErrorCaptured, nextTick, defineAsyncComponent } from 'vue';
import { sendClientError } from './telemetry.js';
import { dialogFocus } from "./lib/dialog.js";
import WorkspaceIcon from "./components/WorkspaceIcon.vue";
import WorkspaceShell from './components/WorkspaceShell.vue';
import { accessibleDestinations, hasPermission, pageFromPath, pageGroup, pathForPage } from './lib/navigation.js';

const rawTg = window.Telegram?.WebApp;

const isTgVersionAtLeast = (ver) => {
  try {
    return Boolean(rawTg?.isVersionAtLeast?.(ver));
  } catch (_) {
    return false;
  }
};

const safeHaptic = {
  impactOccurred: (style) => {
    try {
      if (isTgVersionAtLeast('6.1') && typeof rawTg?.HapticFeedback?.impactOccurred === 'function') {
        rawTg.HapticFeedback.impactOccurred(style);
      }
    } catch (_) {}
  },
  notificationOccurred: (type) => {
    try {
      if (isTgVersionAtLeast('6.1') && typeof rawTg?.HapticFeedback?.notificationOccurred === 'function') {
        rawTg.HapticFeedback.notificationOccurred(type);
      }
    } catch (_) {}
  },
  selectionChanged: () => {
    try {
      if (isTgVersionAtLeast('6.1') && typeof rawTg?.HapticFeedback?.selectionChanged === 'function') {
        rawTg.HapticFeedback.selectionChanged();
      }
    } catch (_) {}
  }
};

const safeBackButton = {
  show: () => {
    try {
      if (isTgVersionAtLeast('6.1') && typeof rawTg?.BackButton?.show === 'function') {
        rawTg.BackButton.show();
      }
    } catch (_) {}
  },
  hide: () => {
    try {
      if (isTgVersionAtLeast('6.1') && typeof rawTg?.BackButton?.hide === 'function') {
        rawTg.BackButton.hide();
      }
    } catch (_) {}
  },
  onClick: (cb) => {
    try {
      if (isTgVersionAtLeast('6.1') && typeof rawTg?.BackButton?.onClick === 'function') {
        rawTg.BackButton.onClick(cb);
      }
    } catch (_) {}
  },
  offClick: (cb) => {
    try {
      if (isTgVersionAtLeast('6.1') && typeof rawTg?.BackButton?.offClick === 'function') {
        rawTg.BackButton.offClick(cb);
      }
    } catch (_) {}
  }
};

const safeAlert = (msg) => {
  try {
    if (isTgVersionAtLeast('6.2') && typeof rawTg?.showAlert === 'function') {
      return rawTg.showAlert(msg);
    }
  } catch (_) {}
  alert(msg);
};

const safeConfirm = (msg, cb) => {
  try {
    if (isTgVersionAtLeast('6.2') && typeof rawTg?.showConfirm === 'function') {
      return rawTg.showConfirm(msg, cb);
    }
  } catch (_) {}
  const confirmed = confirm(msg);
  if (typeof cb === 'function') cb(confirmed);
  return confirmed;
};

// Resilient Telegram bridge with graceful degradation across all platforms
const tg = {
  get initData() { return rawTg?.initData || ''; },
  get initDataUnsafe() { return rawTg?.initDataUnsafe || {}; },
  get colorScheme() { return rawTg?.colorScheme || 'light'; },
  get themeParams() { return rawTg?.themeParams || {}; },
  get platform() { return rawTg?.platform || 'unknown'; },
  get version() { return rawTg?.version || '6.0'; },
  isVersionAtLeast: (ver) => isTgVersionAtLeast(ver),
  expand: () => { try { rawTg?.expand?.(); } catch (_) {} },
  ready: () => { try { rawTg?.ready?.(); } catch (_) {} },
  close: () => { try { rawTg?.close?.(); } catch (_) {} },
  setHeaderColor: (color) => {
    try {
      if (isTgVersionAtLeast('6.1')) rawTg?.setHeaderColor?.(color);
    } catch (_) {}
  },
  setBackgroundColor: (color) => {
    try {
      if (isTgVersionAtLeast('6.1')) rawTg?.setBackgroundColor?.(color);
    } catch (_) {}
  },
  setBottomBarColor: (color) => {
    try {
      if (isTgVersionAtLeast('7.10')) rawTg?.setBottomBarColor?.(color);
    } catch (_) {}
  },
  HapticFeedback: safeHaptic,
  BackButton: safeBackButton,
  showAlert: safeAlert,
  showConfirm: safeConfirm,
  onEvent: (eventType, eventHandler) => {
    try {
      if (typeof rawTg?.onEvent === 'function') {
        rawTg.onEvent(eventType, eventHandler);
      }
    } catch (_) {}
  },
  offEvent: (eventType, eventHandler) => {
    try {
      if (typeof rawTg?.offEvent === 'function') {
        rawTg.offEvent(eventType, eventHandler);
      }
    } catch (_) {}
  },
  openLink: (url, options) => {
    try {
      if (rawTg?.openLink) {
        rawTg.openLink(url, options);
        return;
      }
    } catch (_) {}
    window.open(url, '_blank');
  },
  openTelegramLink: (url) => {
    try {
      if (isTgVersionAtLeast('6.1') && rawTg?.openTelegramLink) {
        rawTg.openTelegramLink(url);
        return;
      }
    } catch (_) {}
    window.open(url, '_blank');
  }
};

try {
  tg.expand();
  tg.ready();
} catch (_) {}

if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js?v=18').then((reg) => {
      reg.update().catch(() => {});
    }).catch(() => {});
  });
}

const MembersPage = defineAsyncComponent(() => import('./features/MembersPage.vue'));
const UpcomingPage = defineAsyncComponent(() => import('./features/UpcomingPage.vue'));
const TemplatesPage = defineAsyncComponent(() => import('./features/TemplatesPage.vue'));
const EventsPage = defineAsyncComponent(() => import('./features/EventsPage.vue'));
const TasksPage = defineAsyncComponent(() => import('./features/TasksPage.vue'));
const AnalyticsPage = defineAsyncComponent(() => import('./features/AnalyticsPage.vue'));
const SettingsPage = defineAsyncComponent(() => import('./features/SettingsPage.vue'));
const FastEntryPage = defineAsyncComponent(() => import('./features/FastEntryPage.vue'));
const MemberFormPage = defineAsyncComponent(() => import('./features/MemberFormPage.vue'));
const TemplateFormPage = defineAsyncComponent(() => import('./features/TemplateFormPage.vue'));
const TodayPage = defineAsyncComponent(() => import('./features/TodayPage.vue'));

export default {
  directives: { dialog: dialogFocus },
  components: { WorkspaceIcon, WorkspaceShell, MembersPage, UpcomingPage, TemplatesPage, EventsPage, TasksPage, AnalyticsPage, SettingsPage, FastEntryPage, MemberFormPage, TemplateFormPage, TodayPage },
  setup() {
    // Theme Management (Supports Telegram Dark/Light + System + Manual Toggle)
    const isDark = ref(false);

    const applyTheme = () => {
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      const tgDark = tg.colorScheme === 'dark';
      const saved = localStorage.getItem('theme_pref');
      const darkActive = saved ? (saved === 'dark') : (tgDark || prefersDark);

      isDark.value = darkActive;
      if (darkActive) {
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
      } else {
        document.documentElement.classList.add('light');
        document.documentElement.classList.remove('dark');
      }
    };

    const toggleTheme = () => {
      isDark.value = !isDark.value;
      localStorage.setItem('theme_pref', isDark.value ? 'dark' : 'light');
      if (isDark.value) {
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
      } else {
        document.documentElement.classList.add('light');
        document.documentElement.classList.remove('dark');
      }
      if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
    };

    applyTheme();
    if (tg.onEvent) tg.onEvent('themeChanged', applyTheme);

    // Navigation State
    const currentTab = ref(pageFromPath(window.location.pathname)); // 'members', 'upcoming', 'templates', 'settings', 'memberForm', 'templateForm'
    const memberView = ref('cards'); // 'cards' | 'families'

    // Offline State & PWA Directory Cache
    const isOfflineMode = ref(!navigator.onLine);

    // Disaster Recovery & Backup Health
    const backupHealth = ref(null);
    const backupVerifying = ref(false);

    // Modal and Form States (declared early for BackButton tracking)
    const eventModalOpen = ref(false);
    const taskModalOpen = ref(false);
    const userModalOpen = ref(false);
    const inviteModalOpen = ref(false);
    const wishModal = ref({
      open: false,
      loading: false,
      sending: false,
      member: null,
      type: 'birthday',
      style: 'pastoral',
      text: '',
      photo: null
    });
    const importModal = ref({
      open: false,
      parsing: false,
      importing: false,
      parsedMembers: [],
      error: ''
    });

    // Unified BackButton management across all tabs, forms, and modals
    const updateBackButtonState = () => {
      const isSubForm = ['memberForm', 'templateForm', 'fastEntry'].includes(currentTab.value);
      const isModalActive = eventModalOpen.value || taskModalOpen.value || userModalOpen.value || inviteModalOpen.value || wishModal.value.open || importModal.value.open;
      if (isSubForm || isModalActive) {
        tg.BackButton.show();
      } else {
        tg.BackButton.hide();
      }
    };

    watch([currentTab, eventModalOpen, taskModalOpen, userModalOpen, inviteModalOpen, () => wishModal.value.open, () => importModal.value.open], () => {
      if (tg.HapticFeedback) tg.HapticFeedback.selectionChanged();
      updateBackButtonState();

    });

    tg.onEvent('backButtonClicked', () => {
      if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
      // 1. Modals have top priority to close first
      if (wishModal.value.open) { wishModal.value.open = false; return; }
      if (importModal.value.open) { importModal.value.open = false; return; }
      if (eventModalOpen.value) { eventModalOpen.value = false; return; }
      if (taskModalOpen.value) { taskModalOpen.value = false; return; }
      if (userModalOpen.value) { userModalOpen.value = false; return; }
      if (inviteModalOpen.value) { inviteModalOpen.value = false; return; }
      // 2. Sub-forms return to their parent list tab
      if (currentTab.value === 'memberForm' || currentTab.value === 'fastEntry') { currentTab.value = 'members'; return; }
      if (currentTab.value === 'templateForm') { currentTab.value = 'templates'; return; }
    });

    // Core Data Collections
    const members = ref([]);
    const templates = ref([]);
    const upcomingEvents = ref({ birthdays: [], weddings: [] });
    const churchEvents = ref([]);
    const tasks = ref([]);
    const churchStats = ref(null);
    const workspaceOverview = ref(null);
    const schedulerStatus = ref(null);
    const dataQuality = ref(null);
    const errorLogs = ref([]);
    const errorStats = ref({ total: null, unresolved: null });
    const errorLoading = ref(false);
    const errorFilter = ref('all'); // 'all', 'unresolved', 'resolved', 'telegram', 'express'
    const errorSearch = ref('');
    const expandedErrorId = ref(null);
    const settings = ref({
      sendTime: '06:00',
      reminderTime: '20:00',
      enableBirthdays: true,
      enableWeddings: true,
      customFields: [],
      geminiApiKey: ''
    });
    const testingGemini = ref(false);

    // Search, Filter & Sort State
    const search = ref('');
    const memberFilter = ref('active'); // 'all', 'active', 'inactive', 'married', 'youth', 'elder', 'pastor'
    const sortBy = ref('name'); // 'name', 'birthday', 'wedding'
    const selectedIds = ref([]);

    // UI Loading & Toast State
    const loading = ref(true);
    const saving = ref(false);
    const triggering = ref(false);
    const toastMessage = ref('');
    const dataLoadError = ref('');
    let toastTimeout = null;

    // Component-level error boundary preventing crashes across sub-views
    if (typeof onErrorCaptured === 'function') {
      onErrorCaptured((err, instance, info) => {
        console.warn('🛡️ [VUE ERROR BOUNDARY]: Intercepted component failure safely:', err?.message || err, info);
        if (typeof sendClientError === 'function') {
          sendClientError(err, `onErrorCaptured: ${info}`);
        }
        return false; // Prevents error from escalating and breaking entire app shell
      });
    }

    const showToast = (msg) => {
      if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
      toastMessage.value = msg;
      if (toastTimeout) clearTimeout(toastTimeout);
      toastTimeout = setTimeout(() => { toastMessage.value = ''; }, 3000);
    };

    // Forms
    const defaultForm = () => ({
      name: '',
      gender: 'male',
      role: '',
      phone: '',
      address: '',
      ministry: '',
      status: 'active',
      membershipDate: '',
      adminNotes: '',
      dob: '',
      weddingDate: '',
      isMarried: false,
      spouseName: '',
      spouseGender: 'female',
      familyName: '',
      isChild: false,
      isPastor: false,
      isActive: true,
      photo: '',
      photoForGreetings: true,
      customData: {}
    });
    const form = ref(defaultForm());

    const defaultTplForm = () => ({ type: 'birthday', category: 'formal', content: '' });
    const tplForm = ref(defaultTplForm());

    // Standalone Browser and Telegram Authentication
    // Robust detection across Telegram Android, iOS, Desktop, Web (weba/webk), and standalone browsers
    const getTgInitData = () => {
      // 1. Direct from window.Telegram.WebApp.initData
      const direct = window.Telegram?.WebApp?.initData || tg.initData || '';
      if (direct && direct.length > 5) {
        return direct;
      }

      // 2. Parse from location.hash if present (#tgWebAppData=...)
      try {
        const hash = window.location.hash || '';
        if (hash.includes('tgWebAppData=')) {
          const hashClean = hash.startsWith('#') ? hash.slice(1) : hash;
          const params = new URLSearchParams(hashClean);
          const fromHash = params.get('tgWebAppData');
          if (fromHash && fromHash.length > 5) {
            return fromHash;
          }
        }
      } catch (_) {}

      return '';
    };

    const isInTelegram = () => {
      // 1. Telegram WebApp platform property (android, ios, tdesktop, macos, weba, webk)
      const platform = window.Telegram?.WebApp?.platform;
      if (platform && platform !== 'unknown') return true;

      // 2. Direct or URL-parsed initData string
      if (getTgInitData().length > 5) return true;

      // 3. User object present in Telegram context
      if (window.Telegram?.WebApp?.initDataUnsafe?.user?.id) return true;

      // 4. URL hash indicators from Telegram Web
      const hash = window.location.hash || '';
      if (hash.includes('tgWebAppData=') || hash.includes('tgWebAppVersion=')) return true;

      // 5. Telegram WebApp version property
      if (window.Telegram?.WebApp?.version && window.Telegram.WebApp.version.length > 0) return true;

      // 6. User-Agent contains Telegram
      if (typeof navigator !== 'undefined' && /Telegram/i.test(navigator.userAgent || '')) return true;

      return false;
    };

    const getStoredToken = () => {
      // Telegram WebApp cryptographically verifiable initData only
      const initData = getTgInitData();
      if (initData && initData.length > 5) {
        return initData;
      }
      return '';
    };

    const authToken = ref(getStoredToken());
    const csrfToken = ref(sessionStorage.getItem('spbc_csrf_token') || '');
    const authModalOpen = ref(false);
    const authenticated = ref(false);
    let authEpoch = 0;
    let loadEpoch = 0;
    const authInputKey = ref('');
    const authError = ref('');
    const authVerifying = ref(false);

    // API Helper with network exception handling & request timeouts
    const apiCall = async (url, method = 'GET', body = null) => {
      // Always re-read initData dynamically (webapp populates it after load)
      const token = authToken.value || '';
      const requestEpoch = authEpoch;
      const upperMethod = (method || 'GET').toUpperCase();
      const opts = {
        method: upperMethod,
        credentials: 'same-origin',
        headers: {}
      };
      if (token) {
        opts.headers['Authorization'] = `Bearer ${token}`;
      }
      if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(upperMethod) && csrfToken.value) {
        opts.headers['X-CSRF-Token'] = csrfToken.value;
      }
      if (body) {
        opts.headers['Content-Type'] = 'application/json';
        opts.body = JSON.stringify(body);
      }
      let res;
      let timeoutId = null;
      try {
        if (typeof AbortController !== 'undefined') {
          const controller = new AbortController();
          timeoutId = setTimeout(() => controller.abort(), 30000);
          opts.signal = controller.signal;
        }
        res = await fetch(`/api${url}`, opts);
      } catch (netErr) {
        if (netErr?.name === 'AbortError') {
          throw new Error('Request timed out. Please check your internet connection.');
        }
        throw new Error('Network connection failed. Please check your internet connection.');
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
      }

      if (requestEpoch !== authEpoch) throw new Error('Session changed');
      if (res.status === 401) lockWorkspace();
      if (!res.ok) {
        const detail = await res.json().catch(() => null);
        throw Object.assign(new Error(detail?.error || `Request failed (${res.status})`), { status: res.status });
      }
      const result = await res.json().catch(() => { throw new Error('The server returned an unexpected response. Please retry.'); });
      if (requestEpoch !== authEpoch) throw new Error('Session changed');
      return result;
    };

    const verifyAndSavePasscode = async () => {
      if (!authInputKey.value || !authInputKey.value.trim()) {
        authError.value = 'Please enter your Admin Passcode or Secret';
        return;
      }
      authVerifying.value = true;
      authError.value = '';
      try {
        const candidate = authInputKey.value.trim();
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ secret: candidate })
        });
        if (!res.ok) {
          throw new Error('Invalid Admin Passcode or Secret Key');
        }
        const data = await res.json();
        if (data.csrfToken) {
          csrfToken.value = data.csrfToken;
          sessionStorage.setItem('spbc_csrf_token', data.csrfToken);
        }
        // Never store secret in browser storage
        authInputKey.value = '';
        currentUser.value = data.user;
        authenticated.value = true;
        sessionStorage.removeItem('spbc_locked');
        authModalOpen.value = false;
        showToast('🔓 Admin Verified Successfully');
        await loadData();
      } catch (err) {
        authError.value = err.message;
      } finally {
        authVerifying.value = false;
      }
    };

    const clearPrivateData = () => {
      members.value = [];
      templates.value = [];
      upcomingEvents.value = { birthdays: [], weddings: [] };
      churchEvents.value = [];
      tasks.value = [];
      churchStats.value = null;
      workspaceOverview.value = null;
      schedulerStatus.value = null;
      dataQuality.value = null;
      errorLogs.value = [];
      errorStats.value = { total: null, unresolved: null };
      authorizedUsers.value = [];
      selectedIds.value = [];
      selectedTaskIds.value = [];
      form.value = defaultForm();
      tplForm.value = defaultTplForm();
      fastSessionMembers.value = [];
      eventModalOpen.value = taskModalOpen.value = userModalOpen.value = inviteModalOpen.value = false;
      wishModal.value = { open: false, member: null, text: '', photo: null, loading: false, sending: false };
      importModal.value = { open: false, parsedMembers: [], error: '' };
      taskStats.value = defaultTaskStats();
      activeInviteUrl.value = '';
      backupHealth.value = null;
      settings.value = { sendTime:'06:00', reminderTime:'20:00', enableBirthdays:true, enableWeddings:true, customFields:[], geminiApiKey:'' };
      commandPaletteOpen.value = false;
    };

    const lockWorkspace = () => {
      ++authEpoch; ++loadEpoch;
      authenticated.value = false;
      authModalOpen.value = true;
      loading.value = false;
      currentUser.value = null;
      authToken.value = ''; csrfToken.value = '';
      for (const key of ['spbc_csrf_token','spbc_auth_session','spbc_tg_init_data']) sessionStorage.removeItem(key);
      sessionStorage.setItem('spbc_locked', '1');
      for (const key of ['spbc_auth_token','spbc_offline_members_cache']) localStorage.removeItem(key);
      clearPrivateData();
    };
    const logoutStandalone = async () => {
      const token = csrfToken.value;
      lockWorkspace();
      try {
        const result = await fetch('/api/auth/logout', {
          method: 'POST', credentials: 'same-origin',
          headers: token ? { 'X-CSRF-Token': token } : {}
        });
        if (!result.ok) authError.value = 'Workspace locked locally. Server session could not be revoked; please try again when connected.';
      } catch (_) { authError.value = 'Workspace locked locally. Server session revocation requires a connection.'; }
    };

    // Navigate to /admin auto-login shortcut (cannot use window directly in Vue 3 templates)
    const goToAdminLogin = () => {
      window.location.href = '/admin';
    };

    // User Management State (Full Access Control & CRUD)
    const authorizedUsers = ref([]);
    const superAdminId = ref('');
    const currentUser = ref(null);
    const availablePages = computed(() => accessibleDestinations(currentUser.value));
    const can = permission => hasPermission(currentUser.value, permission);
    const navigatePage = page => { if (availablePages.value.some(item => item.id === pageGroup(page))) currentTab.value = page; };
    const activeInviteUrl = ref('');
    const generatingInvite = ref(false);
    const userFilter = ref('all'); // 'all', 'active', 'pending', 'suspended'
    const userSearch = ref('');
    const isEditingUser = ref(false);
    const userSaving = ref(false);
    const inviteRole = ref('admin');
    const inviteHours = ref(72);

    const defaultUserPermissions = (role = 'admin') => {
      if (role === 'admin' || role === 'superadmin') {
        return {
          canManageMembers: true,
          canDeleteMembers: true,
          canSendGreetings: true,
          canManageTemplates: true,
          canManageEvents: true,
          canManageTasks: true,
          canExportData: true,
          canManageUsers: true, canViewAnalytics:true, canEditSettings:true
        };
      }
      if (role === 'pastor') {
        return {
          canManageMembers: true,
          canDeleteMembers: true,
          canSendGreetings: true,
          canManageTemplates: true,
          canManageEvents: true,
          canManageTasks: true,
          canExportData: false,
          canManageUsers: false, canViewAnalytics:true, canEditSettings:false
        };
      }
      if (role === 'staff') {
        return {
          canManageMembers: true,
          canDeleteMembers: false,
          canSendGreetings: true,
          canManageTemplates: true,
          canManageEvents: true,
          canManageTasks: true,
          canExportData: false,
          canManageUsers: false, canViewAnalytics:true, canEditSettings:false
        };
      }
      if (role === 'volunteer') {
        return {
          canManageMembers: false,
          canDeleteMembers: false,
          canSendGreetings: true,
          canManageTemplates: false,
          canManageEvents: false,
          canManageTasks: false,
          canExportData: false,
          canManageUsers: false, canViewAnalytics:false, canEditSettings:false
        };
      }
      return {
        canManageMembers: true,
        canDeleteMembers: false,
        canSendGreetings: true,
        canManageTemplates: false,
        canManageEvents: true,
        canManageTasks: true,
        canExportData: false,
        canManageUsers: false, canViewAnalytics:false, canEditSettings:false
      };
    };

    const defaultUserForm = () => ({
      telegramId: '',
      name: '',
      username: '',
      role: 'admin',
      status: 'active',
      notes: '',
      permissions: defaultUserPermissions('admin')
    });

    const userForm = ref(defaultUserForm());

    const onUserRoleChange = () => {
      userForm.value.permissions = defaultUserPermissions(userForm.value.role);
    };

    const loadUsers = async () => {
      try {
        const res = await apiCall('/users');
        authorizedUsers.value = res.users || [];
        superAdminId.value = res.superAdminId || '';

      } catch (_) {}
    };

    const canManageAccount = u => Boolean(u && u.role!=='superadmin' && String(u.telegramId)!==String(superAdminId.value) && String(u.telegramId)!==String(currentUser.value?.id) && (currentUser.value?.role==='superadmin' || u.status==='pending' || Object.entries(u.permissions||{}).every(([key,val])=>!val||can(key))));
    const filteredAuthorizedUsers = computed(() => {
      if (!Array.isArray(authorizedUsers.value)) return [];
      let list = [...authorizedUsers.value];
      if (userFilter.value === 'active') {
        list = list.filter(u => u && u.status === 'active' && !String(u.telegramId || '').startsWith('pending_invite_'));
      } else if (userFilter.value === 'pending') {
        list = list.filter(u => u && u.status === 'pending');
      } else if (userFilter.value === 'suspended') {
        list = list.filter(u => u && (u.status === 'suspended' || u.status === 'revoked'));
      }
      if (userSearch.value && userSearch.value.trim()) {
        const q = userSearch.value.trim().toLowerCase();
        list = list.filter(u =>
          u && (
            (u.name && String(u.name).toLowerCase().includes(q)) ||
            (u.username && String(u.username).toLowerCase().includes(q)) ||
            (u.telegramId && String(u.telegramId).includes(q)) ||
            (u.role && String(u.role).toLowerCase().includes(q))
          )
        );
      }
      return list;
    });

    const activeUsersCount = computed(() =>
      (Array.isArray(authorizedUsers.value) ? authorizedUsers.value : []).filter(u => u && u.status === 'active' && !String(u.telegramId || '').startsWith('pending_invite_')).length
    );
    const pendingUsersCount = computed(() =>
      (Array.isArray(authorizedUsers.value) ? authorizedUsers.value : []).filter(u => u && u.status === 'pending').length
    );
    const suspendedUsersCount = computed(() =>
      (Array.isArray(authorizedUsers.value) ? authorizedUsers.value : []).filter(u => u && (u.status === 'suspended' || u.status === 'revoked')).length
    );

    const openAddUserModal = () => {
      if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
      isEditingUser.value = false;
      userForm.value = defaultUserForm();
      userModalOpen.value = true;
    };

    const openEditUserModal = (u) => {
      if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
      isEditingUser.value = true;
      userForm.value = {
        telegramId: u.telegramId,
        name: u.name || '',
        username: u.username || '',
        role: u.role || 'admin',
        status: u.status || 'active',
        notes: u.notes || '',
        permissions: {
          ...defaultUserPermissions(u.role || 'admin'),
          ...(u.permissions || {})
        }
      };
      userModalOpen.value = true;
    };

    const saveUserAction = async () => {
      if (!userForm.value.telegramId || !String(userForm.value.telegramId).trim()) {
        return tg.showAlert("Telegram ID is required (e.g. 123456789)");
      }
      if (!userForm.value.name || !userForm.value.name.trim()) {
        return tg.showAlert("Leader name is required");
      }
      userSaving.value = true;
      try {
        if (isEditingUser.value) {
          await apiCall(`/users/${userForm.value.telegramId}`, 'PUT', userForm.value);
          showToast(`✅ Updated ${userForm.value.name}`);
        } else {
          await apiCall('/users', 'POST', userForm.value);
          showToast(`🎉 Added ${userForm.value.name} as ${userForm.value.role}`);
        }
        await loadUsers();
        userModalOpen.value = false;
      } catch (err) {
        tg.showAlert(err.message);
      } finally {
        userSaving.value = false;
      }
    };

    const deleteUserAction = async (u) => {
      tg.showConfirm(`Permanently delete ${u.name} (ID: ${u.telegramId}) from authorized leaders?`, async (ok) => {
        if (!ok) return;
        try {
          await apiCall(`/users/${u.telegramId}?hard=true`, 'DELETE');
          showToast(`🗑 Deleted ${u.name}`);
          await loadUsers();
        } catch (err) {
          tg.showAlert(err.message);
        }
      });
    };

    const toggleUserStatusAction = async (u) => {
      try {
        await apiCall(`/users/${u.telegramId}/toggle-status`, 'POST');
        const nextState = u.status === 'active' ? 'Suspended' : 'Activated';
        showToast(`${nextState} ${u.name}`);
        await loadUsers();
      } catch (err) {
        tg.showAlert(err.message);
      }
    };

    const openInviteModal = () => {
      if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
      inviteRole.value = 'admin';
      inviteHours.value = 72;
      inviteModalOpen.value = true;
    };

    const generateInviteLink = async (role = inviteRole.value, hoursValid = inviteHours.value) => {
      generatingInvite.value = true;
      try {
        const res = await apiCall('/users/invite', 'POST', {
          role: role || inviteRole.value,
          hoursValid: hoursValid || inviteHours.value,
          permissions: defaultUserPermissions(role || inviteRole.value)
        });
        activeInviteUrl.value = res.inviteUrl;
        inviteModalOpen.value = false;
        showToast('🔗 Invite Link generated!');
      } catch (err) {
        showToast('❌ ' + err.message);
      } finally {
        generatingInvite.value = false;
      }
    };

    const copyInviteLink = async () => {
      if (!activeInviteUrl.value) return;
      try {
        await navigator.clipboard.writeText(activeInviteUrl.value);
        showToast('📋 Copied to clipboard!');
      } catch (_) {
        showToast('Link: ' + activeInviteUrl.value);
      }
    };

    const shareInviteWhatsApp = () => {
      if (!activeInviteUrl.value) return;
      const text = `⛪ *Salem Primitive Baptist Church (SPBC)*\n\n🕊 Greetings! You are invited to join the church administration bot as an authorized leader.\n\n🔗 *Activate Access:*\n${activeInviteUrl.value}`;
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
    };

    const approveUserAction = async (telegramId, role = 'admin', name = '') => {
      try {
        await apiCall('/users/approve', 'POST', {
          telegramId,
          role,
          name,
          permissions: defaultUserPermissions(role)
        });
        showToast(`✅ Approved ${name || 'user'} as ${role}`);
        await loadUsers();
      } catch (err) {
        showToast('❌ ' + err.message);
      }
    };

    const revokeUserAction = async (telegramId, name = '') => {
      tg.showConfirm(`Are you sure you want to revoke bot access for ${name || 'this leader'}?`, async (ok) => {
        if (!ok) return;
        try {
          await apiCall(`/users/${telegramId}`, 'DELETE');
          showToast('🗑 Leader access revoked');
          await loadUsers();
        } catch (err) {
          tg.showAlert(err.message);
        }
      });
    };

    // Load only the data required by the active feature and authorized role.
    const loadData = async () => {
      if (!authenticated.value) return;
      const epoch = ++loadEpoch;
      loading.value = true;
      dataLoadError.value = '';
      try {
        const me = await apiCall('/me');
        if (epoch !== loadEpoch || !authenticated.value) return;
        if (!me.user) { lockWorkspace(); return; }
        if (currentUser.value && JSON.stringify(currentUser.value.permissions) !== JSON.stringify(me.user.permissions)) clearPrivateData();
        currentUser.value = me.user;
        const page = pageGroup(currentTab.value);
        if (!availablePages.value.some(item => item.id === page)) { currentTab.value = 'today'; return; }
        const jobs = [];
        const add = (permission, url, assign, reset) => {
          if (!can(permission)) return;
          jobs.push(async () => {
            try {
              const data = await apiCall(url);
              if (epoch === loadEpoch && authenticated.value) assign(data);
            } catch (err) {
              if (epoch === loadEpoch && authenticated.value) {
                reset();
                dataLoadError.value = err.status === 403 ? 'Your access to this information has changed.' : 'Some information could not be loaded. Please retry.';
              }
            }
          });
        };
        const list = (r, field) => Array.isArray(r) ? r : r?.[field] || [];
        if (page === 'today') jobs.push(async()=>{
          try { const value=await apiCall('/workspace/overview'); if(epoch===loadEpoch&&authenticated.value)workspaceOverview.value=value; }
          catch{if(epoch===loadEpoch&&authenticated.value){workspaceOverview.value=null;dataLoadError.value='Dashboard could not be loaded. Please retry.';}}
        });
        if (page === 'members') add('canManageMembers', can('canDeleteMembers')?'/members?includeArchived=true':'/members', r=>members.value=list(r,'members'), ()=>members.value=[]);
        if (['members','upcoming'].includes(page)) add('canSendGreetings','/upcoming?days=30', r=>upcomingEvents.value=r || {birthdays:[],weddings:[]}, ()=>upcomingEvents.value={birthdays:[],weddings:[]});
        if (page === 'events') add('canManageEvents','/events', r=>churchEvents.value=list(r,'events'), ()=>churchEvents.value=[]);
        if (page === 'tasks') add('canManageTasks','/tasks', r=>tasks.value=list(r,'tasks'), ()=>tasks.value=[]);
        if (page === 'tasks') add('canManageTasks','/tasks/stats',r=>taskStats.value=r || defaultTaskStats(),()=>taskStats.value=defaultTaskStats());
        if (page === 'templates') add('canManageTemplates','/templates',r=>templates.value=list(r,'templates'),()=>templates.value=[]);
        if (page === 'members') add('canManageMembers','/members/form-schema',r=>settings.value={...settings.value,customFields:r.customFields||[]},()=>settings.value.customFields=[]);
        if (page === 'settings') add('canEditSettings','/settings',r=>settings.value={...settings.value,...r},()=>settings.value={sendTime:'06:00',reminderTime:'20:00',customFields:[]});
        if (page === 'analytics') {
          add('canViewAnalytics','/reports/stats',r=>churchStats.value=r,()=>churchStats.value=null);
          add('canViewAnalytics','/reports/data-quality',r=>dataQuality.value=r,()=>dataQuality.value=null);
          add('canViewAnalytics','/errors',r=>{errorLogs.value=r?.errors || r?.logs || [];errorStats.value={total:r?.total??null,unresolved:r?.unresolvedCount??null};},()=>{errorLogs.value=[];errorStats.value={total:null,unresolved:null};});
          add('canManageMembers','/members',r=>members.value=list(r,'members'),()=>members.value=[]);
        }
        if (page === 'settings') {
          add('canManageUsers','/users',r=>{authorizedUsers.value=r.users || [];superAdminId.value=r.superAdminId || '';},()=>authorizedUsers.value=[]);
          add('canEditSettings','/scheduler/status',r=>schedulerStatus.value=r,()=>schedulerStatus.value=null);
          add('canEditSettings','/backup/health',r=>backupHealth.value=r.health || null,()=>backupHealth.value=null);
        }
        await Promise.all(jobs.map(job=>job()));
      } catch (err) {
        if (epoch === loadEpoch && authenticated.value) {
          if ([401,403].includes(err.status)) lockWorkspace();
          else { clearPrivateData(); dataLoadError.value = 'Unable to verify the session or load data. Please retry.'; }
        }
      } finally { if (epoch === loadEpoch) loading.value = false; }
    };

    let restoringHistory = false;
    const onPopState = () => {
      restoringHistory = true;
      currentTab.value = pageFromPath(window.location.pathname);
      nextTick(() => { restoringHistory = false; });
    };
    watch(currentTab, (page, previous) => {
      if (authenticated.value && !availablePages.value.some(item => item.id === pageGroup(page))) {
        currentTab.value = 'today'; return;
      }
      if (pageGroup(page) !== pageGroup(previous)) {
        if (!restoringHistory) window.history.pushState({}, '', pathForPage(page) + window.location.hash);
        if (authenticated.value) void loadData();
      }
    });
    const onOnline = () => { isOfflineMode.value = false; if (authenticated.value) void loadData(); };
    const onOffline = () => { ++authEpoch; ++loadEpoch; loading.value = false; isOfflineMode.value = true; clearPrivateData(); dataLoadError.value = 'Offline. Private records are not stored on this device.'; };
    const onShortcut = event => {
      if (!authenticated.value) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault(); commandPaletteOpen.value ? closeCommandPalette() : openCommandPalette();
      } else if (event.key === 'Escape' && commandPaletteOpen.value) closeCommandPalette();
    };
    onMounted(async () => {
      for (const key of ['spbc_auth_token','spbc_offline_members_cache']) localStorage.removeItem(key);
      for (const key of ['spbc_auth_session','spbc_tg_init_data']) sessionStorage.removeItem(key);
      window.addEventListener('popstate', onPopState);
      window.addEventListener('online', onOnline);
      window.addEventListener('offline', onOffline);
      window.addEventListener('keydown', onShortcut);
      try {
        const token = getTgInitData();
        authToken.value = token;
        if (!token && sessionStorage.getItem('spbc_locked')) throw new Error('Workspace locked');
        const result = await fetch('/api/auth/verify', { method: token ? 'POST' : 'GET', credentials: 'same-origin', headers: token ? { Authorization: `Bearer ${token}` } : {} });
        if (!result.ok) throw new Error('Session verification required');
        const data = await result.json();
        if (!data.success || !data.user) throw new Error('Session verification required');
        csrfToken.value = data.csrfToken || '';
        if (csrfToken.value) sessionStorage.setItem('spbc_csrf_token', csrfToken.value);
        currentUser.value = data.user;
        authenticated.value = true;
        authModalOpen.value = false;
        sessionStorage.removeItem('spbc_locked');
        await loadData();
      } catch (_) { lockWorkspace(); }
    });
    onUnmounted(() => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('keydown', onShortcut);
    });

    // Age Calculator
    const getAge = (dob) => {
      if (!dob) return null;
      const today = new Date();
      const birth = new Date(dob);
      let age = today.getFullYear() - birth.getFullYear();
      const m = today.getMonth() - birth.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
      return age;
    };

    // Contacts-style grouping: A-Z sections when sorting by name, one flat group otherwise
    const selectMode = ref(false);
    watch([memberFilter,search],()=>{selectedIds.value=[];selectMode.value=false;});
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthDay = (v) => {
      const mmdd = String(v || '').slice(-5);
      const [mm, dd] = mmdd.split('-').map(Number);
      return mm >= 1 && mm <= 12 && dd ? `${MONTHS[mm - 1]} ${dd}` : String(v || '');
    };
    const memberGroups = computed(() => {
      const list = filteredMembers.value;
      if (sortBy.value !== 'name') return list.length ? [{ letter: '', items: list }] : [];
      const map = new Map();
      for (const m of list) {
        const ch = (m.name || '#').trim().charAt(0).toUpperCase();
        const key = /[A-Z\u0B80-\u0BFF]/.test(ch) ? ch : '#';
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(m);
      }
      return [...map.entries()].map(([letter, items]) => ({ letter, items }));
    });

    // Metrics Overview
    const archivedMember = m => m.isDeleted || m.status==='archived';
    const totalCount = computed(() => members.value.filter(m=>!archivedMember(m)).length);
    const activeCount = computed(() => members.value.filter(m => !archivedMember(m) && m.isActive !== false).length);
    const marriedCount = computed(() => members.value.filter(m => !archivedMember(m) && m.isMarried).length);
    const celebrationsCount = computed(() => (upcomingEvents.value.birthdays?.length || 0) + (upcomingEvents.value.weddings?.length || 0));

    // Filtered & Sorted Members
    const filteredMembers = computed(() => {
      let list = members.value.filter(m=>memberFilter.value==='archived'?archivedMember(m):!archivedMember(m));

      // Filter by Status / Demographics
      if (memberFilter.value === 'active') list = list.filter(m => m.isActive !== false);
      if (memberFilter.value === 'missingPhoto') list = list.filter(m => m.isActive !== false && !m.photo);
      if (memberFilter.value === 'withPhoto') list = list.filter(m => m.isActive !== false && m.photo);
      if (memberFilter.value === 'inactive') list = list.filter(m => m.isActive === false);
      if (memberFilter.value === 'married') list = list.filter(m => m.isMarried);
      if (memberFilter.value === 'pastor') list = list.filter(m => m.isPastor);
      if (memberFilter.value === 'youth') {
        list = list.filter(m => {
          const age = getAge(m.dob);
          return m.isChild || (age !== null && age < 30);
        });
      }
      if (memberFilter.value === 'elder') {
        list = list.filter(m => {
          const age = getAge(m.dob);
          return age !== null && age >= 60;
        });
      }

      // Search Query
      if (search.value) {
        const s = search.value.toLowerCase().trim();
        list = list.filter(m =>
          (m.name || '').toLowerCase().includes(s) ||
          (m.role || '').toLowerCase().includes(s) ||
          (m.familyName || '').toLowerCase().includes(s) ||
          (m.spouseName || '').toLowerCase().includes(s)
        );
      }

      // Sort
      if (sortBy.value === 'name') {
        list.sort((a, b) => a.name.localeCompare(b.name));
      } else if (sortBy.value === 'birthday') {
        list.sort((a, b) => (a.birthday || '99-99').localeCompare(b.birthday || '99-99'));
      } else if (sortBy.value === 'wedding') {
        list.sort((a, b) => (a.wedding || '99-99').localeCompare(b.wedding || '99-99'));
      }

      return list;
    });

    // Helper to calculate age from DOB
    const computeAge = (dob) => {
      if (!dob) return null;
      const b = new Date(dob);
      if (isNaN(b.getTime())) return null;
      const now = new Date();
      let age = now.getFullYear() - b.getFullYear();
      const m = now.getMonth() - b.getMonth();
      if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
      return age >= 0 ? age : null;
    };

    // Grouped Family Units (Legacy map for backward compatibility)
    const groupedFamilies = computed(() => {
      const groups = Object.create(null);
      for (const m of filteredMembers.value) {
        const famName = m.familyName?.trim() || 'General Roster';
        if (!groups[famName]) groups[famName] = [];
        groups[famName].push(m);
      }
      return groups;
    });

    // Rich Household / Family Tree Structure
    const structuredFamilies = computed(() => {
      const map = new Map();
      const unassigned = [];

      for (const m of filteredMembers.value) {
        const famName = m.familyName?.trim();
        if (famName) {
          if (!map.has(famName)) map.set(famName, []);
          map.get(famName).push(m);
        } else {
          unassigned.push(m);
        }
      }

      const list = [];

      for (const [famName, membersList] of map.entries()) {
        // Hierarchy for Head of Household:
        // 1. Pastor / Elder / Deacon
        // 2. Married male
        // 3. Adult male
        // 4. Any adult
        // 5. First member
        let head = membersList.find(m => m.isPastor || ['pastor', 'elder', 'deacon', 'treasurer', 'secretary'].includes((m.role || '').toLowerCase()));
        if (!head) {
          head = membersList.find(m => m.gender === 'male' && m.isMarried);
        }
        if (!head) {
          head = membersList.find(m => m.gender === 'male' && !m.isChild);
        }
        if (!head) {
          head = membersList.find(m => !m.isChild);
        }
        if (!head) {
          head = membersList[0];
        }

        // Identify spouse of head
        let spouse = null;
        if (head) {
          spouse = membersList.find(m => {
            if (m._id === head._id) return false;
            if (head.spouseId && m._id === head.spouseId) return true;
            if (head.spouseName && m.name && m.name.toLowerCase() === head.spouseName.toLowerCase()) return true;
            if (m.spouseName && head.name && head.name.toLowerCase() === m.spouseName.toLowerCase()) return true;
            return false;
          });
          if (!spouse && head.isMarried) {
            spouse = membersList.find(m => m._id !== head._id && m.gender !== head.gender && m.isMarried);
          }
        }

        // Identify children / dependents
        const children = membersList.filter(m => {
          if (m._id === head?._id || (spouse && m._id === spouse._id)) return false;
          if (m.isChild) return true;
          if (head && m.parentId && m.parentId === head._id) return true;
          if (spouse && m.parentId && m.parentId === spouse._id) return true;
          const age = computeAge(m.dob);
          if (age !== null && age < 18) return true;
          return false;
        });

        // Other household members (elderly parents, relatives, etc.)
        const others = membersList.filter(m => {
          if (m._id === head?._id) return false;
          if (spouse && m._id === spouse._id) return false;
          if (children.some(c => c._id === m._id)) return false;
          return true;
        });

        // Household contact details
        const primaryPhone = head?.phone || spouse?.phone || membersList.find(m => m.phone)?.phone || '';
        const primaryAddress = head?.address || spouse?.address || membersList.find(m => m.address)?.address || '';
        const weddingDate = head?.weddingDate || spouse?.weddingDate || '';
        const weddingKey = head?.wedding || spouse?.wedding || '';

        list.push({
          name: famName,
          isUnassigned: false,
          totalCount: membersList.length,
          head,
          spouse,
          children,
          others,
          allMembers: membersList,
          primaryPhone,
          primaryAddress,
          weddingDate,
          weddingKey
        });
      }

      list.sort((a, b) => a.name.localeCompare(b.name));

      if (unassigned.length > 0) {
        list.push({
          name: 'General Roster (Unassigned Household)',
          isUnassigned: true,
          totalCount: unassigned.length,
          head: null,
          spouse: null,
          children: [],
          others: unassigned,
          allMembers: unassigned,
          primaryPhone: '',
          primaryAddress: '',
          weddingDate: '',
          weddingKey: ''
        });
      }

      return list;
    });

    const householdStats = computed(() => {
      const activeFamilies = structuredFamilies.value.filter(f => !f.isUnassigned);
      const totalHouseholds = activeFamilies.length;
      const totalInHouseholds = activeFamilies.reduce((sum, f) => sum + f.totalCount, 0);
      const unassignedGroup = structuredFamilies.value.find(f => f.isUnassigned);
      const unassignedCount = unassignedGroup ? unassignedGroup.totalCount : 0;
      const avgSize = totalHouseholds > 0 ? (totalInHouseholds / totalHouseholds).toFixed(1) : '0';
      return {
        totalHouseholds,
        totalInHouseholds,
        unassignedCount,
        avgSize
      };
    });

    const addFamilyMember = (familyName) => {
      if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
      form.value = { ...defaultForm(), familyName: familyName || '' };
      currentTab.value = 'memberForm';
    };

    const openFamilyWhatsApp = (phone) => {
      if (!phone) return;
      const clean = phone.replace(/[^0-9]/g, '');
      window.open(`https://wa.me/${clean}`, '_blank');
    };

    // Selection
    const selectAll = () => {
      if (selectedIds.value.length === filteredMembers.value.length) {
        selectedIds.value = [];
      } else {
        selectedIds.value = filteredMembers.value.map(m => m._id);
      }
    };

    const bulkAction = async (action, value) => {
      if (!selectedIds.value.length) return;
      const count = selectedIds.value.length;
      tg.showConfirm(`${action==='delete'?'Archive':action==='restore'?'Restore':'Update'} ${count} members?`, async (ok) => {
        if (!ok) return;
        let payload = null;
        let endpointAction = action;
        if (action === 'active') {
          endpointAction = 'update';
          payload = { status: value ? "active" : "inactive" };
        }
        try {
          const result = await apiCall('/members/bulk', 'POST', { ids: selectedIds.value, action: endpointAction, payload });
          if (!result.success) { await loadData(); throw new Error('Some members could not be updated. Review the selection and retry.'); }
          selectedIds.value = [];
          await loadData();
          showToast(`${count} members ${action==='delete'?'archived':action==='restore'?'restored':'updated'}`);
        } catch (e) {
          tg.showAlert(e.message);
        }
      });
    };

    // Member Form
    const openMemberForm = (m = null) => {
      if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
      const base = m ? { ...defaultForm(), ...m, photo: m.photo ? 'stored' : '', customData: m.customData || {} } : defaultForm();
      if (base.isPastor && !base.role) {
        base.role = 'Pastor';
      } else if (!base.isPastor && /pastor/i.test(base.role || '')) {
        base.isPastor = true;
      }
      form.value = base;
      currentTab.value = 'memberForm';
    };

    // Unify Role / Designation with isPastor flag automatically
    watch(() => form.value?.role, (newRole) => {
      if (!form.value) return;
      if (/pastor/i.test(newRole || '')) {
        form.value.isPastor = true;
      } else if (newRole && !/pastor/i.test(newRole)) {
        form.value.isPastor = false;
      }
    });

    // Auto-sync isChild when dob is entered
    watch(() => form.value?.dob, (newDob) => {
      if (!form.value || !newDob) return;
      const age = getAge(newDob);
      if (age !== null) {
        form.value.isChild = age < 18;
      }
    });

    const handlePhotoFileInput = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
        e.target.value = '';
        return tg.showAlert('Choose a JPEG, PNG or WebP photo under 8 MB.');
      }
      const target = form.value;
      try {
        const bitmap = await createImageBitmap(file);
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext('2d');
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        let photo = canvas.toDataURL('image/jpeg', .82);
        for (let quality = .7; photo.length > 140000 && quality >= .3; quality -= .1) {
          photo = canvas.toDataURL('image/jpeg', quality);
        }
        if (photo.length > 140000) throw new Error('Photo could not be compressed.');
        if (form.value !== target) return;
        form.value.photo = photo;
        showToast('Photo attached');
      } catch {
        e.target.value = '';
        tg.showAlert('Could not open this photo. Try a different image.');
      }
    };

    const saveMember = async () => {
      const trimmedName = (form.value.name || '').trim();
      if (!trimmedName) return tg.showAlert("Full Name is required!");
      if (form.value.isMarried) {
        if (!form.value.spouseName || !form.value.spouseName.trim()) {
          return tg.showAlert("Spouse name is required when Married is enabled.");
        }
        if (form.value.gender && form.value.spouseGender && form.value.gender === form.value.spouseGender) {
          return tg.showAlert("Spouse gender must be different from member gender.");
        }
      }

      const isPastor = /pastor/i.test(form.value.role || '') || Boolean(form.value.isPastor);
      form.value.isPastor = isPastor;

      saving.value = true;
      try {
        const payload = {
          ...form.value,
          name: trimmedName,
          birthday: form.value.dob ? form.value.dob.substring(5) : (form.value.birthday || ''),
          wedding: form.value.isMarried ? (form.value.weddingDate ? form.value.weddingDate.substring(5) : (form.value.wedding || '')) : '',
          spouseName: form.value.isMarried ? (form.value.spouseName || '').trim() : '',
          spouseGender: form.value.isMarried ? form.value.spouseGender : null,
          spouseId: form.value.isMarried && form.value.spouseId ? form.value.spouseId : null,
          parentId: form.value.parentId ? form.value.parentId : null,
          weddingDate: form.value.isMarried ? form.value.weddingDate : ''
        };

        if (form.value._id && payload.photo === 'stored') delete payload.photo;
        if (!form.value._id) {
          // Pre-save duplicate collision inspection
          const dupRes = await apiCall('/members/check-duplicate', 'POST', {name: payload.name, phone: payload.phone, dob: payload.dob, familyName: payload.familyName}).catch(() => ({ duplicates: [] }));
          if (dupRes.duplicates && dupRes.duplicates.length > 0) {
            const firstDup = dupRes.duplicates[0];
            const proceed = confirm(`⚠️ Warning: Potential duplicate detected with "${firstDup.name}" (${firstDup.reason}).\n\nDo you want to proceed and save this new member profile?`);
            if (!proceed) {
              saving.value = false;
              return;
            }
          }
        }
        await apiCall(form.value._id ? `/members/${form.value._id}` : '/members', form.value._id ? 'PUT' : 'POST', payload);
        await loadData();
        currentTab.value = 'members';
        showToast("Profile saved successfully");
      } catch (e) {
        tg.showAlert(e.message);
      } finally {
        saving.value = false;
      }
    };

    // ==========================================
    // FAST MEMBER ENTRY MODE (RAPID REGISTRATION)
    // ==========================================
    const defaultFastForm = (retained = {}) => ({
      name: '',
      gender: 'male',
      role: 'Member',
      familyName: retained.familyName || '',
      phone: retained.phone || '',
      address: retained.address || '',
      dob: '',
      ageEstimate: '',
      birthYear: null,
      isChild: false,
      isPastor: false,
      isMarried: false,
      spouseName: '',
      weddingDate: '',
      status: 'active'
    });

    const fastForm = ref(defaultFastForm());
    const retainHousehold = ref(true);
    const fastSessionMembers = ref([]);
    const fastSaving = ref(false);

    // Dynamic known family names for datalist autocomplete
    const existingFamilies = computed(() => {
      const set = new Set();
      for (const m of members.value) {
        if (m.familyName && m.familyName.trim()) {
          set.add(m.familyName.trim());
        }
      }
      return Array.from(set).sort();
    });

    const existingRoles = ['Member', 'Youth', 'Elder', 'Deacon', 'Choir', 'Sunday School', 'Pastor', 'Treasurer', 'Secretary'];

    // Fast Age Estimator
    const handleAgeEstimateChange = () => {
      const val = fastForm.value.ageEstimate;
      if (val === '' || val === null || val === undefined) { fastForm.value.birthYear = null; return; }
      const age = parseInt(val, 10);
      if (!isNaN(age) && age >= 0 && age <= 120) {
        const currentYear = new Date().getFullYear();
        const birthYear = currentYear - age;
        fastForm.value.birthYear = birthYear;
        fastForm.value.dob = "";
        if (age < 18) {
          fastForm.value.isChild = true;
          if (fastForm.value.role === 'Member') fastForm.value.role = 'Youth';
        } else {
          fastForm.value.isChild = false;
        }
      }
    };

    const setFastPrefix = (prefix) => {
      const current = fastForm.value.name.replace(/^(Bro\.|Sis\.|Pastor|Master)\s*/i, '').trim();
      fastForm.value.name = prefix + (current ? ' ' + current : ' ');
      const el = document.getElementById('fast-name-input');
      if (el) el.focus();
    };

    const setFastRole = (role) => {
      fastForm.value.role = role;
      if (role === 'Youth' || role === 'Sunday School') {
        fastForm.value.isChild = true;
      }
      if (role === 'Pastor') {
        fastForm.value.isPastor = true;
      }
      if (tg.HapticFeedback) tg.HapticFeedback.selectionChanged();
    };

    const resetFastForm = (keepFamily = true) => {
      const retained = {};
      if (keepFamily && retainHousehold.value) {
        retained.familyName = fastForm.value.familyName;
        retained.phone = fastForm.value.phone;
        retained.address = fastForm.value.address;
      }
      fastForm.value = defaultFastForm(retained);
      setTimeout(() => {
        const el = document.getElementById('fast-name-input');
        if (el) el.focus();
      }, 50);
    };

    const openFastEntry = (prefillFamily = '') => {
      if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
      resetFastForm(false);
      if (prefillFamily) {
        fastForm.value.familyName = prefillFamily;
        const match = members.value.find(m => m.familyName === prefillFamily);
        if (match) {
          if (match.address) fastForm.value.address = match.address;
          if (match.phone) fastForm.value.phone = match.phone;
        }
      }
      currentTab.value = 'fastEntry';
      setTimeout(() => {
        const el = document.getElementById('fast-name-input');
        if (el) el.focus();
      }, 100);
    };

    const saveFastMember = async (addAnother = true) => {
      if (!fastForm.value.name || !fastForm.value.name.trim()) {
        tg.showAlert("Please enter member full name!");
        const el = document.getElementById('fast-name-input');
        if (el) el.focus();
        return;
      }

      fastSaving.value = true;
      try {
        const payload = { ...fastForm.value };
        delete payload.ageEstimate;
        if (payload.dob) payload.birthYear = null;

        if (payload.dob) payload.birthday = payload.dob.substring(5);
        if (payload.weddingDate) payload.wedding = payload.weddingDate.substring(5);

        const newMember = await apiCall('/members', 'POST', payload);
        members.value.unshift(newMember);
        fastSessionMembers.value.unshift(newMember);

        if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
        showToast(`⚡ Added "${newMember.name}"!`);

        if (addAnother) {
          resetFastForm(true);
        } else {
          currentTab.value = 'members';
          await loadData();
        }
      } catch (e) {
        tg.showAlert(e.message);
      } finally {
        fastSaving.value = false;
      }
    };

    window.addEventListener('keydown', (e) => {
      if (currentTab.value === 'fastEntry') {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          saveFastMember(true);
        }
      }
    });

    // Template Form
    const openTemplateForm = (t = null) => {
      if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
      tplForm.value = t ? { ...t } : defaultTplForm();
      currentTab.value = 'templateForm';
    };

    const insertVariable = (varName) => {
      tplForm.value.content = (tplForm.value.content || '') + ` ${varName}`;
      showToast(`Added ${varName}`);
    };

    const saveTemplate = async () => {
      if (!tplForm.value.content || !tplForm.value.content.trim()) {
        return tg.showAlert("Template content cannot be empty!");
      }
      saving.value = true;
      try {
        if (tplForm.value._id) {
          await apiCall(`/templates/${tplForm.value._id}`, 'PUT', tplForm.value);
        } else {
          await apiCall('/templates', 'POST', tplForm.value);
        }
        await loadData();
        currentTab.value = 'templates';
        showToast("Template saved successfully");
      } catch (e) {
        tg.showAlert(e.message);
      } finally {
        saving.value = false;
      }
    };

    const archiveMember = async (id) => {
      tg.showConfirm("Archive this member? They will be removed from active rosters and greetings.", async (ok) => {
        if (!ok) return;
        try {
          await apiCall(`/members/${id}/archive`, 'POST');
          await loadData();
          showToast("Member archived");
          currentTab.value = 'members';
        } catch (e) {
          tg.showAlert(e.message);
        }
      });
    };

    const restoreMember = async (id) => {
      try {
        await apiCall(`/members/${id}/restore`, 'POST');
        await loadData();
        showToast("Member restored to active roster");
        currentTab.value='members';
      } catch (e) {
        tg.showAlert(e.message);
      }
    };

    // Event Management
    const defaultEventForm = () => ({
      title: '',
      category: 'special_service',
      description: '',
      startDate: new Date().toISOString().slice(0, 10),
      startTime: '09:30',
      venue: 'SPBC Church Hall',
      status: 'scheduled'
    });
    const eventForm = ref(defaultEventForm());
    const eventFilter = ref('all'); // 'all', 'upcoming', 'past'

    const openEventForm = (item = null) => {
      if (item) {
        eventForm.value = {
          _id: item._id,
          title: item.title || '',
          category: item.category || 'special_service',
          description: item.description || '',
          startDate: item.startDate ? new Date(item.startDate).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
          startTime: item.startTime || '09:30',
          venue: item.venue || 'SPBC Church Hall',
          status: item.status || 'scheduled'
        };
      } else {
        eventForm.value = defaultEventForm();
      }
      eventModalOpen.value = true;
    };

    const saveEvent = async () => {
      if (!eventForm.value.title || !eventForm.value.startDate) {
        return tg.showAlert("Title and Date are required!");
      }
      saving.value = true;
      try {
        await apiCall(eventForm.value._id ? `/events/${eventForm.value._id}` : '/events', eventForm.value._id ? 'PUT' : 'POST', eventForm.value);
        await loadData();
        eventModalOpen.value = false;
        eventForm.value = defaultEventForm();
        showToast("Church event saved");
      } catch (e) {
        tg.showAlert(e.message);
      } finally {
        saving.value = false;
      }
    };

    const deleteEvent = async (id) => {
      tg.showConfirm("Are you sure you want to delete this event?", async (ok) => {
        if (!ok) return;
        try {
          await apiCall(`/events/${id}`, 'DELETE');
          await loadData();
          showToast("Event deleted");
        } catch (e) {
          tg.showAlert(e.message);
        }
      });
    };

    const exportICS = async () => {
      try {
        const token = authToken.value || '';
        const headers = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;
        const res = await fetch('/api/events/export/ics', {
          credentials: 'same-origin',
          headers
        });
        if (!res.ok) throw new Error('Export failed');
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'spbc_church_calendar.ics';
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        showToast("📅 Calendar (.ics) export downloaded");
      } catch (err) {
        tg.showAlert(err.message || 'Export failed');
      }
    };

    const filteredChurchEvents = computed(() => {
      let list = [...churchEvents.value];
      const today = new Date().toISOString().slice(0, 10);
      if (eventFilter.value === 'upcoming') {
        list = list.filter(e => {
          const d = e.startDate ? (typeof e.startDate === 'string' ? e.startDate.slice(0, 10) : new Date(e.startDate).toISOString().slice(0, 10)) : '';
          return d >= today;
        });
      } else if (eventFilter.value === 'past') {
        list = list.filter(e => {
          const d = e.startDate ? (typeof e.startDate === 'string' ? e.startDate.slice(0, 10) : new Date(e.startDate).toISOString().slice(0, 10)) : '';
          return d < today;
        });
      }
      return list;
    });

    // Calendar Month Grid View
    const calendarMonth = ref(new Date());
    const calendarMonthDays = computed(() => {
      const year = calendarMonth.value.getFullYear();
      const month = calendarMonth.value.getMonth();
      const firstDayIndex = new Date(year, month, 1).getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();

      const days = [];
      for (let i = 0; i < firstDayIndex; i++) {
        days.push({ day: null, dateStr: null, events: [] });
      }

      for (let d = 1; d <= daysInMonth; d++) {
        const mm = String(month + 1).padStart(2, '0');
        const dd = String(d).padStart(2, '0');
        const dateStr = `${year}-${mm}-${dd}`;
        const mmdd = `${mm}-${dd}`;

        const dayEvents = [];
        // Match church events
        churchEvents.value.forEach(e => {
          if (e.startDate === dateStr) dayEvents.push({ label: e.title, type: 'church' });
        });
        // Match birthdays
        members.value.forEach(m => {
          if (m.birthday === mmdd && m.isActive !== false) dayEvents.push({ label: m.name, type: 'birthday' });
          if (m.wedding === mmdd && m.isMarried && m.isActive !== false) dayEvents.push({ label: m.name, type: 'wedding' });
        });

        days.push({ day: d, dateStr, events: dayEvents });
      }
      return days;
    });

    const shiftCalendarMonth = (delta) => {
      const d = new Date(calendarMonth.value);
      d.setDate(1);
      d.setMonth(d.getMonth() + delta);
      calendarMonth.value = d;
    };

    // Duplicate Member Merger Action
    const mergeMemberAction = async (targetId, sourceId) => {
      tg.showConfirm("Merge these two member records? All details will be consolidated into the primary profile and the duplicate will be archived.", async (ok) => {
        if (!ok) return;
        try {
          await apiCall('/members/merge', 'POST', { targetId, sourceId });
          await loadData();
          if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
          showToast("🎉 Duplicate member merged successfully!");
        } catch (e) {
          tg.showAlert(e.message);
        }
      });
    };

    // ==========================================
    // TASKFLOW & TASK MANAGEMENT
    // ==========================================
    const defaultTaskStats = () => ({
      total: 0,
      active: 0,
      completed: 0,
      overdue: 0,
      totalEstimatedMins: 0,
      completedEstimatedMins: 0
    });
    const taskStats = ref(defaultTaskStats());

    const defaultTaskForm = () => ({
      title: '',
      description: '',
      category: 'general',
      priority: 'medium',
      status: 'todo',
      dueDate: '',
      dueTime: '',
      assignee: 'Admin',
      pinned: false,
      recurring: 'none',
      estimatedTime: '',
      tags: [],
      subtasks: [],
      tagInput: '',
      subtaskInput: ''
    });

    const taskForm = ref(defaultTaskForm());
    const taskFilter = ref('all'); // 'all', 'pending', 'completed', 'overdue'
    const taskPriorityFilter = ref('all'); // 'all', 'low', 'medium', 'high', 'urgent'
    const taskTagFilter = ref('all');
    const taskSearch = ref('');
    const taskSortField = ref('manual'); // 'manual', 'dueDate', 'priority', 'title', 'createdAt'
    const taskSortOrder = ref('asc');

    // Quick Add State
    const quickAddText = ref('');
    const quickAddPriority = ref('medium');
    const quickAddSubmitting = ref(false);

    // Multi-Select State
    const selectedTaskIds = ref([]);

    // Expandable details state per task
    const expandedSubtasks = ref({});
    const expandedNotes = ref({});
    const expandedAttachments = ref({});
    const taskSubtaskInputs = ref({});
    const taskNoteInputs = ref({});

    const loadTasks = async () => {
      if (pageGroup(currentTab.value) === "today") return loadData();
      try {
        const [taskList, stats] = await Promise.all([
          apiCall('/tasks').catch(() => []),
          apiCall('/tasks/stats').catch(() => defaultTaskStats())
        ]);
        tasks.value = taskList;
        if (stats) taskStats.value = stats;
      } catch (err) {
        console.error("Failed to load tasks", err);
      }
    };

    const executeQuickAdd = async () => {
      if (!quickAddText.value || !quickAddText.value.trim()) {
        return showToast("⚠️ Please enter a task title or command");
      }
      quickAddSubmitting.value = true;
      try {
        await apiCall('/tasks', 'POST', {
          quickAdd: true,
          text: quickAddText.value.trim(),
          priority: quickAddPriority.value
        });
        quickAddText.value = '';
        await loadTasks();
        if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
        showToast("✨ Task added!");
      } catch (err) {
        showToast("❌ " + err.message);
      } finally {
        quickAddSubmitting.value = false;
      }
    };

    const openTaskForm = (item = null) => {
      if (item) {
        taskForm.value = {
          _id: item._id,
          title: item.title || '',
          description: item.description || '',
          category: item.category || 'general',
          priority: item.priority || 'medium',
          status: item.status || (item.completed ? 'completed' : 'todo'),
          dueDate: item.dueDate ? (typeof item.dueDate === 'string' ? item.dueDate.slice(0, 10) : new Date(item.dueDate).toISOString().slice(0, 10)) : '',
          dueTime: item.dueTime || '',
          assignee: item.assignee || 'Admin',
          pinned: !!item.pinned,
          recurring: item.recurring || 'none',
          estimatedTime: item.estimatedTime != null ? String(item.estimatedTime) : '',
          tags: Array.isArray(item.tags) ? [...item.tags] : [],
          subtasks: Array.isArray(item.subtasks) ? JSON.parse(JSON.stringify(item.subtasks)) : [],
          tagInput: '',
          subtaskInput: ''
        };
      } else {
        taskForm.value = defaultTaskForm();
      }
      taskModalOpen.value = true;
    };

    const addTagToForm = () => {
      const val = (taskForm.value.tagInput || '').trim().toLowerCase();
      if (val && !taskForm.value.tags.includes(val)) {
        taskForm.value.tags.push(val);
        taskForm.value.tagInput = '';
      }
    };

    const removeTagFromForm = (tag) => {
      taskForm.value.tags = taskForm.value.tags.filter(t => t !== tag);
    };

    const addSubtaskToForm = () => {
      const val = (taskForm.value.subtaskInput || '').trim();
      if (val) {
        taskForm.value.subtasks.push({ text: val, done: false });
        taskForm.value.subtaskInput = '';
      }
    };

    const removeSubtaskFromForm = (idx) => {
      taskForm.value.subtasks.splice(idx, 1);
    };

    const saveTask = async () => {
      if (!taskForm.value.title || !taskForm.value.title.trim()) {
        return tg.showAlert("Task title is required!");
      }
      saving.value = true;
      try {
        const payload = {
          title: taskForm.value.title.trim(),
          description: taskForm.value.description || '',
          category: taskForm.value.category || 'general',
          priority: taskForm.value.priority || 'medium',
          status: taskForm.value.status || 'todo',
          dueDate: taskForm.value.dueDate || '',
          dueTime: taskForm.value.dueTime || '',
          assignee: taskForm.value.assignee || 'Admin',
          pinned: !!taskForm.value.pinned,
          recurring: taskForm.value.recurring || 'none',
          estimatedTime: taskForm.value.estimatedTime ? parseInt(taskForm.value.estimatedTime, 10) : 0,
          tags: taskForm.value.tags || [],
          subtasks: taskForm.value.subtasks || []
        };
        await apiCall(taskForm.value._id ? `/tasks/${taskForm.value._id}` : '/tasks', taskForm.value._id ? 'PUT' : 'POST', payload);
        await loadTasks();
        taskModalOpen.value = false;
        taskForm.value = defaultTaskForm();
        if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
        showToast("Task saved successfully");
      } catch (e) {
        tg.showAlert(e.message);
      } finally {
        saving.value = false;
      }
    };

    const toggleTaskComplete = async (t) => {
      try {
        await apiCall(`/tasks/${t._id}/toggle`, 'POST');
        await loadTasks();
        if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('medium');
        showToast(t.status === 'completed' || t.completed ? "Task reopened" : "Task marked completed!");
      } catch (e) {
        tg.showAlert(e.message);
      }
    };

    const toggleTaskPinAction = async (t) => {
      try {
        t.pinned = !t.pinned;
        await apiCall(`/tasks/${t._id}/pin`, 'POST');
        await loadTasks();
        if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
        showToast(t.pinned ? "📌 Pinned to top" : "Unpinned");
      } catch (e) {
        tg.showAlert(e.message);
      }
    };

    const deleteTask = async (id) => {
      tg.showConfirm("Are you sure you want to delete this task?", async (ok) => {
        if (!ok) return;
        try {
          await apiCall(`/tasks/${id}`, 'DELETE');
          await loadTasks();
          showToast("Task deleted");
        } catch (e) {
          tg.showAlert(e.message);
        }
      });
    };

    const updateTaskStatus = async (task, newStatus) => {
      try {
        await apiCall(`/tasks/${task._id}`, 'PUT', { status: newStatus });
        task.status = newStatus;
        await loadTasks();
        if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
        showToast(`Moved to ${newStatus}`);
      } catch (e) {
        tg.showAlert(e.message);
      }
    };

    // Subtask actions
    const toggleSubtasksExpanded = (taskId) => {
      expandedSubtasks.value[taskId] = !expandedSubtasks.value[taskId];
    };

    const addSubtaskAction = async (task) => {
      const text = (taskSubtaskInputs.value[task._id] || '').trim();
      if (!text) return;
      try {
        const updated = await apiCall(`/tasks/${task._id}/subtasks`, 'POST', { text });
        task.subtasks = updated.subtasks;
        taskSubtaskInputs.value[task._id] = '';
        if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
      } catch (err) {
        showToast("❌ " + err.message);
      }
    };

    const toggleSubtaskAction = async (task, sub) => {
      try {
        sub.done = !sub.done;
        await apiCall(`/tasks/${task._id}/subtasks/${sub._id}/toggle`, 'POST');
        if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
      } catch (err) {
        sub.done = !sub.done;
        showToast("❌ " + err.message);
      }
    };

    const deleteSubtaskAction = async (task, sub) => {
      try {
        await apiCall(`/tasks/${task._id}/subtasks/${sub._id}`, 'DELETE');
        task.subtasks = task.subtasks.filter(s => s._id !== sub._id);
      } catch (err) {
        showToast("❌ " + err.message);
      }
    };

    // Notes thread actions
    const toggleNotesExpanded = (taskId) => {
      expandedNotes.value[taskId] = !expandedNotes.value[taskId];
    };

    const addNoteAction = async (task) => {
      const text = (taskNoteInputs.value[task._id] || '').trim();
      if (!text) return;
      try {
        const author = currentUser.value?.name || 'Admin';
        const updated = await apiCall(`/tasks/${task._id}/notes`, 'POST', { text, author });
        task.notes = updated.notes;
        taskNoteInputs.value[task._id] = '';
        if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
      } catch (err) {
        showToast("❌ " + err.message);
      }
    };

    const deleteNoteAction = async (task, note) => {
      try {
        await apiCall(`/tasks/${task._id}/notes/${note._id}`, 'DELETE');
        task.notes = task.notes.filter(n => n._id !== note._id);
      } catch (err) {
        showToast("❌ " + err.message);
      }
    };

    // Attachments actions
    const toggleAttachmentsExpanded = (taskId) => {
      expandedAttachments.value[taskId] = !expandedAttachments.value[taskId];
    };

    const handleTaskAttachmentUpload = async (task, event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        return tg.showAlert("File is too large! Maximum attachment size is 5MB.");
      }
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const dataUrl = e.target.result;
          const updated = await apiCall(`/tasks/${task._id}/attachments`, 'POST', {
            filename: file.name,
            mimeType: file.type || 'application/octet-stream',
            size: file.size,
            data: dataUrl
          });
          task.attachments = updated.attachments;
          if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
          showToast(`📎 Attached ${file.name}`);
        } catch (err) {
          showToast("❌ " + err.message);
        }
      };
      reader.readAsDataURL(file);
      event.target.value = '';
    };

    const deleteTaskAttachmentAction = async (task, att) => {
      try {
        await apiCall(`/tasks/${task._id}/attachments/${att._id}`, 'DELETE');
        task.attachments = task.attachments.filter(a => a._id !== att._id);
        showToast("Attachment removed");
      } catch (err) {
        showToast("❌ " + err.message);
      }
    };

    // Multi-Select & Bulk Actions
    const isTaskSelected = (id) => selectedTaskIds.value.includes(id);

    const toggleSelectTask = (id) => {
      const idx = selectedTaskIds.value.indexOf(id);
      if (idx > -1) {
        selectedTaskIds.value.splice(idx, 1);
      } else {
        selectedTaskIds.value.push(id);
      }
    };

    const selectAllFilteredTasks = () => {
      if (selectedTaskIds.value.length === filteredTasks.value.length) {
        selectedTaskIds.value = [];
      } else {
        selectedTaskIds.value = filteredTasks.value.map(t => t._id);
      }
    };

    const clearSelectedTasks = () => {
      selectedTaskIds.value = [];
    };

    const executeTaskBulkAction = async (action, value = null) => {
      if (!selectedTaskIds.value.length) return;
      try {
        await apiCall('/tasks/bulk', 'POST', {
          ids: selectedTaskIds.value,
          action,
          value
        });
        selectedTaskIds.value = [];
        await loadTasks();
        if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
        showToast(`Bulk ${action} completed`);
      } catch (err) {
        showToast("❌ " + err.message);
      }
    };

    // Helpers
    const formatEstimate = (mins) => {
      if (!mins || mins <= 0) return '';
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      if (h === 0) return `${m}m`;
      if (m === 0) return `${h}h`;
      return `${h}h ${m}m`;
    };

    const formatRelativeDue = (dueDate, dueTime) => {
      if (!dueDate) return '';
      const todayStr = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })).toISOString().slice(0, 10);
      const d = dueDate.slice(0, 10);
      const diffMs = new Date(d) - new Date(todayStr);
      const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
      const timePart = dueTime ? ` at ${dueTime}` : '';
      if (diffDays === 0) return `Today${timePart}`;
      if (diffDays === 1) return `Tomorrow${timePart}`;
      if (diffDays === -1) return `Yesterday${timePart}`;
      if (diffDays < -1) return `${Math.abs(diffDays)}d overdue`;
      return `In ${diffDays}d${timePart}`;
    };

    const allTags = computed(() => {
      const tagSet = new Set();
      tasks.value.forEach(t => {
        if (Array.isArray(t.tags)) {
          t.tags.forEach(tag => tagSet.add(tag));
        }
      });
      return Array.from(tagSet);
    });

    const progressPercentage = computed(() => {
      if (!taskStats.value.total) return 0;
      return Math.round((taskStats.value.completed / taskStats.value.total) * 100);
    });

    const overdueTasksCount = computed(() => {
      const todayStr = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })).toISOString().slice(0, 10);
      return tasks.value.filter(t => t.status !== 'completed' && t.status !== 'cancelled' && t.dueDate && t.dueDate.slice(0, 10) < todayStr).length;
    });

    const priorityWeights = { urgent: 4, high: 3, medium: 2, low: 1 };

    const filteredTasks = computed(() => {
      let list = [...tasks.value];
      const todayStr = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })).toISOString().slice(0, 10);

      // Search filter
      if (taskSearch.value && taskSearch.value.trim()) {
        const q = taskSearch.value.trim().toLowerCase();
        list = list.filter(t => {
          const matchTitle = (t.title || '').toLowerCase().includes(q);
          const matchDesc = (t.description || '').toLowerCase().includes(q);
          const matchAssignee = (t.assignee || '').toLowerCase().includes(q);
          const matchTags = Array.isArray(t.tags) && t.tags.some(tag => tag.toLowerCase().includes(q));
          return matchTitle || matchDesc || matchAssignee || matchTags;
        });
      }

      // Status filter
      if (taskFilter.value === 'pending' || taskFilter.value === 'active') {
        list = list.filter(t => t.status !== 'completed' && t.status !== 'cancelled' && !t.completed);
      } else if (taskFilter.value === 'completed') {
        list = list.filter(t => t.status === 'completed' || t.completed === true);
      } else if (taskFilter.value === 'overdue') {
        list = list.filter(t => t.status !== 'completed' && t.status !== 'cancelled' && !t.completed && t.dueDate && t.dueDate.slice(0, 10) < todayStr);
      }

      // Priority filter
      if (taskPriorityFilter.value && taskPriorityFilter.value !== 'all') {
        list = list.filter(t => t.priority === taskPriorityFilter.value);
      }

      // Tag filter
      if (taskTagFilter.value && taskTagFilter.value !== 'all') {
        list = list.filter(t => Array.isArray(t.tags) && t.tags.includes(taskTagFilter.value));
      }

      // Sort: pinned float to top always!
      list.sort((a, b) => {
        const aPinned = !!a.pinned;
        const bPinned = !!b.pinned;
        if (aPinned !== bPinned) {
          return aPinned ? -1 : 1;
        }

        if (taskSortField.value === 'dueDate') {
          if (!a.dueDate) return 1;
          if (!b.dueDate) return -1;
          return a.dueDate.localeCompare(b.dueDate);
        } else if (taskSortField.value === 'priority') {
          const wa = priorityWeights[a.priority] || 0;
          const wb = priorityWeights[b.priority] || 0;
          return wb - wa;
        } else if (taskSortField.value === 'title') {
          return (a.title || '').localeCompare(b.title || '');
        } else if (taskSortField.value === 'createdAt') {
          return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        } else {
          // Manual ordering
          return (a.order ?? 0) - (b.order ?? 0);
        }
      });

      return list;
    });

    const deleteTemplate = async () => {
      tg.showConfirm("Delete this template?", async (ok) => {
        if (!ok) return;
        saving.value = true;
        try {
          await apiCall(`/templates/${tplForm.value._id}`, 'DELETE');
          await loadData();
          currentTab.value = 'templates';
          showToast("Template deleted");
        } catch (e) {
          tg.showAlert(e.message);
        } finally {
          saving.value = false;
        }
      });
    };

    // Live AI Wish Preview & Sender Modal
    const openWishModal = async (member, type = 'birthday', style = 'pastoral') => {
      wishModal.value = {
        open: true,
        loading: true,
        sending: false,
        member,
        type,
        style,
        text: '',
        photo: Boolean(member.hasPhoto || (member.photo && member.photoForGreetings !== false)),
        cardDataUrl: null,
        cardGenerating: false
      };

      try {
        const res = await apiCall('/actions/preview-wish', 'POST', {
          memberId: member._id,
          type,
          style,
          forceNew: true
        });
        wishModal.value.text = res.preview;
        wishModal.value.photo = Boolean(res.hasPhoto);
      } catch (err) {
        wishModal.value.text = `இனிய ${type === 'birthday' ? 'பிறந்தநாள்' : 'திருமண நாள்'} வாழ்த்துகள், ${member.name}!`;
      } finally {
        wishModal.value.loading = false;
      }
    };

    const regenerateWish = async (newStyle) => {
      const style = newStyle || wishModal.value.style || 'pastoral';
      wishModal.value.style = style;
      wishModal.value.loading = true;
      wishModal.value.cardDataUrl = null;
      try {
        const res = await apiCall('/actions/preview-wish', 'POST', {
          memberId: wishModal.value.member?._id,
          type: wishModal.value.type,
          style,
          forceNew: true
        });
        if (res && res.preview) {
          wishModal.value.text = res.preview;
          wishModal.value.photo = Boolean(res.hasPhoto);
          showToast("✨ Fresh greeting card generated!");
        } else {
          showToast("⚠️ Could not generate fresh wish");
        }
      } catch (err) {
        showToast("⚠️ " + (err.message || "Failed to regenerate wish"));
      } finally {
        wishModal.value.loading = false;
      }
    };

    const copyWishToClipboard = async () => {
      if (!wishModal.value.text) return;
      if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(wishModal.value.text);
          showToast("📋 Copied to clipboard! Ready to paste into WhatsApp.");
        } else {
          showToast("📋 Select and copy the text box above.");
        }
      } catch (err) {
        showToast("📋 Select and copy the text box above.");
      }
    };

    const openWhatsAppWish = () => {
      if (!wishModal.value.text) return;
      if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('medium');
      const encoded = encodeURIComponent(wishModal.value.text);
      const url = `https://api.whatsapp.com/send?text=${encoded}`;
      if (tg.openTelegramLink && tg.openLink) {
        tg.openLink(url);
      } else {
        window.open(url, '_blank');
      }
    };

    const generateStatusCardAction = async () => {
      if (!wishModal.value.text) return;
      wishModal.value.cardGenerating = true;
      try {
        const { generateCelebrationCard } = await import('./js/canvasCardGenerator.js');
        const pUrl = wishModal.value.photo && wishModal.value.member?._id ? photoUrl(wishModal.value.member._id) + '?purpose=greeting' : null;
        const dataUrl = await generateCelebrationCard({
          member: wishModal.value.member,
          type: wishModal.value.type,
          text: wishModal.value.text,
          photoSrc: pUrl
        });
        wishModal.value.cardDataUrl = dataUrl;
        if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
        showToast("🎨 Status card generated!");
      } catch (err) {
        showToast("⚠️ Could not generate card: " + (err.message || err));
      } finally {
        wishModal.value.cardGenerating = false;
      }
    };

    const downloadStatusCardAction = () => {
      if (!wishModal.value.cardDataUrl) return;
      if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
      const a = document.createElement('a');
      a.href = wishModal.value.cardDataUrl;
      const safeName = (wishModal.value.member?.name || 'celebrant').replace(/\s+/g, '_');
      a.download = `SPBC_${safeName}_${wishModal.value.type}_Card.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast("📥 Celebratory Card downloaded!");
    };

    // Bulk CSV Import
    const openImportModal = () => {
      importModal.value = {
        open: true,
        parsing: false,
        importing: false,
        parsedMembers: [],
        error: ''
      };
    };

    const parseCSVFile = (event) => {
      const file = event.target.files[0];
      if (!file) return;

      importModal.value.parsing = true;
      importModal.value.error = '';

      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const text = e.target.result;
          const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);
          if (lines.length < 2) throw new Error("CSV has no data rows");

          const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/[\"\']/g, ''));
          const parsed = [];

          for (let i = 1; i < lines.length; i++) {
            const cols = lines[i].split(',').map(c => c.trim().replace(/^[\"\']|[\"\']$/g, ''));
            if (!cols[0]) continue;

            const row = {};
            headers.forEach((h, idx) => {
              row[h] = cols[idx] || '';
            });

            parsed.push({
              name: row.name || cols[0],
              gender: (row.gender || cols[1] || 'male').toLowerCase().includes('f') ? 'female' : 'male',
              role: row.role || cols[2] || 'Member',
              dob: row.dob || row.birthday || '',
              weddingDate: row.weddingdate || row.anniversary || '',
              isMarried: Boolean(row.ismarried === 'true' || row.spouse || row.weddingdate),
              spouseName: row.spousename || row.spouse || '',
              familyName: row.familyname || row.family || ''
            });
          }

          importModal.value.parsedMembers = parsed;
          showToast(`✅ Parsed ${parsed.length} members`);
        } catch (err) {
          importModal.value.error = "Failed to parse CSV: " + err.message;
        } finally {
          importModal.value.parsing = false;
        }
      };
      reader.readAsText(file);
    };

    const executeBulkImport = async () => {
      if (!importModal.value.parsedMembers.length) return;
      importModal.value.importing = true;
      try {
        const res = await apiCall('/members/import', 'POST', { members: importModal.value.parsedMembers });
        await loadData();
        importModal.value.open = false;
        showToast(`🎉 Imported ${res.count} members!`);
      } catch (err) {
        importModal.value.error = err.message;
      } finally {
        importModal.value.importing = false;
      }
    };

    // System Settings & Actions
    const saveSettings = async () => {
      saving.value = true;
      try {
        await apiCall('/settings', 'POST', settings.value);
        showToast('Settings saved successfully');
        schedulerStatus.value=await apiCall('/scheduler/status').catch(()=>null);
      } catch (e) {
        tg.showAlert(e.message);
      } finally {
        saving.value = false;
      }
    };

    const testGeminiKey = async () => {
      testingGemini.value = true;
      try {
        const res = await apiCall('/actions/test-gemini', 'POST', { apiKey: settings.value.geminiApiKey });
        if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
        showToast('✅ ' + (res.message || 'Gemini API Connected!'));
      } catch (err) {
        if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('error');
        showToast('❌ ' + (err.message || 'Gemini connection failed'));
      } finally {
        testingGemini.value = false;
      }
    };

    const triggerAction = async (act) => {
      triggering.value = true;
      try {
        const res = await apiCall(`/actions/${act}`, 'POST');
        if (act === 'trigger-today') {
          showToast(`Success: Prepared ${res.count} celebrations for Admin Review!`);
        } else {
          showToast("🔔 Ping sent to Admin chat!");
        }
      } catch (e) {
        tg.showAlert(e.message);
      } finally {
        triggering.value = false;
      }
    };

    const exportCSV = async () => {
      try {
        const token = authToken.value || '';
        const headers = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;
        const res = await fetch('/api/export', {
          credentials: 'same-origin',
          headers
        });
        if (!res.ok) throw new Error("Export failed");
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = "church_database.csv";
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        showToast("📥 Database downloaded");
      } catch (e) {
        tg.showAlert(e.message || "Export failed");
      }
    };

    const openDirectory = async () => {
      try {
        const token = authToken.value || '';
        const headers = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;
        const res = await fetch('/api/directory', {
          credentials: 'same-origin',
          headers
        });
        if (!res.ok) throw new Error('Failed to load directory');
        const html = await res.text();
        const win = window.open('', '_blank');
        if (win) {
          win.document.open();
          win.document.write(html);
          win.document.close();
        } else {
          showToast('Popup blocked. Please allow popups.');
        }
      } catch (e) {
        tg.showAlert(e.message || 'Failed to open directory');
      }
    };

    // System Error Logs Management
    const loadErrorLogs = async () => {
      errorLoading.value = true;
      try {
        let url = `/errors?limit=50`;
        if (errorFilter.value === 'unresolved') url += `&resolved=false`;
        else if (errorFilter.value === 'resolved') url += `&resolved=true`;
        else if (['telegram', 'express', 'system'].includes(errorFilter.value)) url += `&source=${errorFilter.value}`;

        if (errorSearch.value.trim()) {
          url += `&search=${encodeURIComponent(errorSearch.value.trim())}`;
        }

        const res = await apiCall(url);
        errorLogs.value = res.logs || [];
        errorStats.value = {
          total: res.total ?? null,
          unresolved: res.unresolvedCount ?? null
        };
      } catch (e) {
        errorLogs.value=[];errorStats.value={total:null,unresolved:null};showToast('Unable to load error logs.');
      } finally {
        errorLoading.value = false;
      }
    };

    const resolveErrorLogAction = async (id) => {
      try {
        await apiCall(`/errors/${id}/resolve`, 'POST');
        const target = errorLogs.value.find(l => l._id === id);
        if (target) {
          target.resolved = true;
          target.resolvedBy = currentUser.value?.name || 'Admin';
          target.resolvedAt = new Date().toISOString();
        }
        if (errorStats.value.unresolved > 0) errorStats.value.unresolved--;
        showToast("✅ Error marked as resolved");
      } catch (e) {
        tg.showAlert(e.message);
      }
    };

    const deleteErrorLogAction = async (id) => {
      tg.showConfirm("Are you sure you want to delete this error log entry?", async (confirmed) => {
        if (!confirmed) return;
        try {
          await apiCall(`/errors/${id}`, 'DELETE');
          errorLogs.value = errorLogs.value.filter(l => l._id !== id);
          if (errorStats.value.total > 0) errorStats.value.total--;
          showToast("🗑 Error entry deleted");
        } catch (e) {
          tg.showAlert(e.message);
        }
      });
    };

    const clearResolvedErrorsAction = async () => {
      tg.showConfirm("Clear all resolved error logs from the database?", async (confirmed) => {
        if (!confirmed) return;
        try {
          const res = await apiCall('/errors/clear', 'POST', { onlyResolved: true });
          showToast(`🧹 Purged ${res.deletedCount || 0} resolved error entries`);
          await loadErrorLogs();
        } catch (e) {
          tg.showAlert(e.message);
        }
      });
    };

    const toggleErrorExpanded = (id) => {
      expandedErrorId.value = expandedErrorId.value === id ? null : id;
    };

    const copyErrorDetails = (err) => {
      const report = [
        `🚨 **Bug Report / Error Log Details**`,
        `- **Timestamp:** ${new Date(err.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`,
        `- **Source:** ${err.source.toUpperCase()}`,
        `- **Endpoint / Action:** \`${err.endpoint || 'N/A'}\``,
        `- **Status Code:** ${err.statusCode || 500}`,
        `- **User ID / Name:** ${err.userId || 'anonymous'} (${err.userName || 'N/A'})`,
        `- **Error Message:** \`${err.message}\``,
        ``,
        `**Stack Trace:**`,
        '```',
        err.stack || 'No stack trace captured',
        '```',
        ``,
        `**Context Payload:**`,
        '```json',
        JSON.stringify(err.context || {}, null, 2),
        '```'
      ].join('\n');

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(report)
          .then(() => showToast("📋 Error report copied to clipboard!"))
          .catch(() => tg.showAlert(report));
      } else {
        tg.showAlert(report);
      }
    };

    watch([errorFilter], () => {
      loadErrorLogs();
    });

    // Formatting Helpers
    const getInitials = (name) => {
      if (!name) return '??';
      return name.split(' ').map(n => n[0]).filter(Boolean).join('').substring(0, 2).toUpperCase();
    };

    const avatarColors = ['#355e48', '#5d6b50', '#556a72', '#805b46', '#4c6255', '#6d5969'];
    const avatarStyle = (name = '') => {
      let hash = 0;
      for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
      const color = avatarColors[Math.abs(hash) % avatarColors.length];
      return { backgroundColor: color };
    };

    const photoUrl = (id) => {
      return `/api/members/${id}/photo`;
    };

    const getCelebrationPill = (mmdd, isToday) => {
      if (isToday) return { label: 'Today 🎉', class: 'bg-emerald-500 text-white font-bold animate-pulse' };
      return { label: mmdd, class: 'bg-indigo-50 text-indigo-700 font-semibold' };
    };

    const getRoleBadge = (m) => {
      if (!m) return null;
      const roleName = (m.role || '').trim();
      const isPastor = Boolean(m.isPastor || /pastor/i.test(roleName));

      if (/associate pastor/i.test(roleName)) {
        return {
          label: 'Associate Pastor',
          class: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
        };
      }
      if (/pastor/i.test(roleName) || isPastor) {
        return {
          label: 'Pastor',
          class: 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
        };
      }
      if (/treasurer/i.test(roleName)) {
        return {
          label: 'Treasurer',
          class: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
        };
      }
      if (/secretary/i.test(roleName)) {
        return {
          label: 'Secretary',
          class: 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800'
        };
      }
      if (/elder/i.test(roleName)) {
        return {
          label: 'Elder',
          class: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
        };
      }
      if (/deacon/i.test(roleName)) {
        return {
          label: 'Deacon',
          class: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
        };
      }
      if (/worship/i.test(roleName)) {
        return {
          label: roleName,
          class: 'bg-fuchsia-50 dark:bg-fuchsia-950/60 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-200 dark:border-fuchsia-800'
        };
      }
      if (/youth/i.test(roleName)) {
        return {
          label: roleName,
          class: 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800'
        };
      }
      if (/sunday school|teacher/i.test(roleName)) {
        return {
          label: 'Sunday School',
          class: 'bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800'
        };
      }
      if (roleName && !/^member$/i.test(roleName)) {
        return {
          label: roleName,
          class: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
        };
      }
      return null;
    };

    const formatEndpoint = (ep) => {
      if (!ep) return '';
      try {
        if (ep.startsWith('http://') || ep.startsWith('https://')) {
          const u = new URL(ep);
          return u.pathname || '/';
        }
      } catch (_) {}
      if (ep.includes('#tgWebAppData') || ep.includes('?')) {
        return ep.split('#')[0].split('?')[0] || ep;
      }
      return ep.length > 35 ? ep.substring(0, 32) + '...' : ep;
    };

    // ==========================================
    // DISASTER RECOVERY & BACKUP INTEGRITY
    // ==========================================
    const loadBackupHealth = async () => {
      if (!can('canEditSettings')) return;
      try { backupHealth.value = (await apiCall('/backup/health')).health; } catch (_) { backupHealth.value = null; }
    };
    const runBackupVerificationAction = async () => {
      backupVerifying.value = true;
      try {
        const data = await apiCall('/backup/verify', 'POST', {});
        backupHealth.value = data.health;
        showToast(data.health?.healthy ? 'Archive authenticated. Restore rehearsal still required.' : 'No local encrypted archive found.');
      } catch (error) { showToast(error.message); }
      finally { backupVerifying.value = false; }
    };

    // ==========================================
    // GLOBAL COMMAND PALETTE (Ctrl+K / ⌘K)
    // ==========================================
    const commandPaletteOpen = ref(false);
    const commandPaletteQuery = ref('');
    const commandPaletteSelectedIndex = ref(0);

    const openCommandPalette = () => {
      commandPaletteOpen.value = true;
      commandPaletteQuery.value = '';
      commandPaletteSelectedIndex.value = 0;
      nextTick(() => {
        const inp = document.getElementById('command-palette-input');
        if (inp) inp.focus();
      });
    };

    const closeCommandPalette = () => {
      commandPaletteOpen.value = false;
      commandPaletteQuery.value = '';
      commandPaletteSelectedIndex.value = 0;
    };

    const workspaceSearchResults=ref([]);
    const workspaceSearchState=ref("idle");
    watch([commandPaletteQuery,commandPaletteOpen],([input,open],_previous,onCleanup)=>{
      workspaceSearchResults.value=[];commandPaletteSelectedIndex.value=0;workspaceSearchState.value="idle";
      const q=input.trim();
      if(!open||q.length<2)return;
      if(q.length>80){workspaceSearchState.value="too_long";return;}
      let valid=true;
      workspaceSearchState.value="loading";
      const timer=setTimeout(async()=>{
        try{
          const data=await apiCall('/workspace/search?q='+encodeURIComponent(q));
          if(valid&&authenticated.value){workspaceSearchResults.value=Array.isArray(data.results)?data.results:[];workspaceSearchState.value="ready";}
        }catch{if(valid)workspaceSearchState.value="error";}
      },250);
      onCleanup(()=>{valid=false;clearTimeout(timer);});
    });
    const commandPaletteResults = computed(() => {
      const q = commandPaletteQuery.value.trim().toLowerCase();
      const results = [];

      // 1. Core Actions & Navigation
      const permissions = {add_member:'canManageMembers',fast_entry:'canManageMembers',add_event:'canManageEvents',add_task:'canManageTasks',import_csv:'canManageMembers',export_csv:'canExportData',export_ics:'canManageEvents',tab_wishes:'canSendGreetings',tab_reports:'canViewAnalytics',tab_settings:'canEditSettings'};
      const actions = [
        { id: 'act:add_member', title: 'Add New Member', subtitle: 'Add a new member to the church directory', icon: 'people', category: 'Action', action: () => openMemberForm() },
        { id: 'act:fast_entry', title: 'Fast Member Entry', subtitle: 'Quickly batch-add family members with presets', icon: 'people', category: 'Action', action: () => openFastEntry() },
        { id: 'act:add_event', title: 'Schedule Church Event', subtitle: 'Add worship service, prayer vigil, or fellowship', icon: 'calendar', category: 'Action', action: () => openEventForm() },
        { id: 'act:add_task', title: 'Create Ministry Task', subtitle: 'Add a new administrative follow-up task', icon: 'tasks', category: 'Action', action: () => openTaskForm() },
        { id: 'act:import_csv', title: 'Import Members CSV', subtitle: 'Bulk import church member roster spreadsheet', icon: 'document', category: 'Action', action: () => openImportModal() },
        { id: 'act:export_csv', title: 'Export Members CSV', subtitle: 'Download church directory as UTF-8 CSV', icon: 'document', category: 'Action', action: () => exportCSV() },
        { id: 'act:export_ics', title: 'Export Church Calendar (.ics)', subtitle: 'Export RFC-compliant calendar feed', icon: 'calendar', category: 'Action', action: () => exportICS() },
        ...availablePages.value.map(item=>({id:"nav:"+item.id,title:item.label,subtitle:"Open "+item.label.toLowerCase(),icon:item.icon,category:"Navigation",action:()=>navigatePage(item.id)})),
        { id: 'act:toggle_theme', title: 'Toggle Light / Dark Mode', subtitle: 'Switch color theme', icon: isDark.value ? 'sun' : 'moon', category: 'Preference', action: () => toggleTheme() }
      ].filter(action => !permissions[action.id.slice(4)] || can(permissions[action.id.slice(4)]));

      if (!q) {
        return actions;
      }

      // Filter actions
      for (const act of actions) {
        if (act.title.toLowerCase().includes(q) || act.subtitle.toLowerCase().includes(q)) {
          results.push(act);
        }
      }

      for(const record of workspaceSearchResults.value){
        results.push({id:record.kind+":"+record.id,title:record.title,subtitle:record.subtitle,
          icon:record.kind==="members"?"people":record.kind==="events"?"calendar":"tasks",
          category:record.kind==="members"?"Member":record.kind==="events"?"Event":"Task",
          action:()=>openWorkspaceRecord(record.kind,record.id)});
      }
      return results;
    });

    const executeCommandPaletteItem = (item) => {
      if (!item) return;
      closeCommandPalette();
      if (typeof item.action === 'function') {
        item.action();
      }
    };

    const navigateCommandPalette = (delta) => {
      const len = commandPaletteResults.value.length;
      if (len === 0) return;
      commandPaletteSelectedIndex.value = (commandPaletteSelectedIndex.value + delta + len) % len;
      nextTick(()=>document.getElementById("workspace-result-"+commandPaletteSelectedIndex.value)?.scrollIntoView({block:"nearest"}));
    };

    const openWorkspaceRecord = async (kind,id) => {
      try {
        const record=await apiCall('/workspace/record/'+encodeURIComponent(kind)+'/'+encodeURIComponent(id));
        if(!authenticated.value||!record?._id)return;
        if(kind==='members'&&can('canManageMembers'))openMemberForm(record);
        if(kind==='events'&&can('canManageEvents'))openEventForm(record);
        if(kind==='tasks'&&can('canManageTasks'))openTaskForm(record);
      }catch(err){showToast(err.message||'Could not open record');}
    };
    const completeDashboardTask=async id=>{
      await apiCall('/tasks/'+encodeURIComponent(id),'PUT',{status:'completed'});
      showToast('Task completed');
      await loadData();
    };
    const featureContext = {
      workspaceOverview,schedulerStatus,openWorkspaceRecord,completeDashboardTask,
      authenticated, availablePages, can, navigatePage, apiCall,
      loadData,
      isDark, toggleTheme,
      authToken, csrfToken, authModalOpen, authInputKey, authError, authVerifying, verifyAndSavePasscode, logoutStandalone, goToAdminLogin, isInTelegram,
      currentTab, memberView, members, templates, upcomingEvents, churchEvents, tasks, churchStats, dataQuality, settings,
      search, memberFilter, sortBy, selectedIds,
      loading, saving, triggering, toastMessage, showToast, dataLoadError,
      form, tplForm, wishModal, importModal, eventForm, taskForm,
      eventModalOpen, taskModalOpen, eventFilter, taskFilter,
      totalCount, activeCount, marriedCount, celebrationsCount, overdueTasksCount,
      filteredMembers, memberGroups, selectMode, monthDay, groupedFamilies, structuredFamilies, householdStats, filteredChurchEvents, filteredTasks,
      selectAll, bulkAction, openMemberForm, addFamilyMember, openFamilyWhatsApp, saveMember, archiveMember, restoreMember,
      openTemplateForm, saveTemplate, deleteTemplate, insertVariable,
      openEventForm, saveEvent, deleteEvent, exportICS,
      openTaskForm, saveTask, deleteTask, toggleTaskComplete, updateTaskStatus,
      taskStats, taskSearch, taskPriorityFilter, taskTagFilter, taskSortField, taskSortOrder,
      quickAddText, quickAddPriority, quickAddSubmitting, executeQuickAdd,
      selectedTaskIds, isTaskSelected, toggleSelectTask, selectAllFilteredTasks, clearSelectedTasks, executeTaskBulkAction,
      expandedSubtasks, toggleSubtasksExpanded, taskSubtaskInputs, addSubtaskAction, toggleSubtaskAction, deleteSubtaskAction,
      expandedNotes, toggleNotesExpanded, taskNoteInputs, addNoteAction, deleteNoteAction,
      expandedAttachments, toggleAttachmentsExpanded, handleTaskAttachmentUpload, deleteTaskAttachmentAction,
      toggleTaskPinAction, loadTasks, addTagToForm, removeTagFromForm, addSubtaskToForm, removeSubtaskFromForm,
      formatEstimate, formatRelativeDue, allTags, progressPercentage,
      openWishModal, regenerateWish, copyWishToClipboard, openWhatsAppWish, generateStatusCardAction, downloadStatusCardAction,
      openImportModal, parseCSVFile, executeBulkImport,
      handlePhotoFileInput, calendarMonth, calendarMonthDays, shiftCalendarMonth, mergeMemberAction,
      fastForm, retainHousehold, fastSessionMembers, fastSaving, existingFamilies, existingRoles,
      handleAgeEstimateChange, setFastPrefix, setFastRole, resetFastForm, openFastEntry, saveFastMember,
      saveSettings, testGeminiKey, testingGemini, triggerAction, exportCSV, openDirectory,
      errorLogs, errorStats, errorLoading, errorFilter, errorSearch, expandedErrorId,
      loadErrorLogs, resolveErrorLogAction, deleteErrorLogAction, clearResolvedErrorsAction, toggleErrorExpanded, copyErrorDetails,
      authorizedUsers, superAdminId, currentUser, activeInviteUrl, generatingInvite,
      userModalOpen, isEditingUser, userSaving, inviteModalOpen, inviteRole, inviteHours,
      userFilter, userSearch, userForm, filteredAuthorizedUsers,canManageAccount,
      activeUsersCount, pendingUsersCount, suspendedUsersCount,
      openAddUserModal, openEditUserModal, onUserRoleChange, saveUserAction, deleteUserAction, toggleUserStatusAction, openInviteModal,
      loadUsers, generateInviteLink, copyInviteLink, shareInviteWhatsApp, approveUserAction, revokeUserAction,
      getAge, computeAge, getInitials, avatarStyle, photoUrl, getCelebrationPill, getRoleBadge, formatEndpoint,
      commandPaletteOpen, commandPaletteQuery, commandPaletteResults, commandPaletteSelectedIndex, workspaceSearchState,
      openCommandPalette, closeCommandPalette, executeCommandPaletteItem, navigateCommandPalette,
      isOfflineMode, backupHealth, backupVerifying, loadBackupHealth, runBackupVerificationAction
    };
    return { ...featureContext, featureContext };
  }
};
</script>
