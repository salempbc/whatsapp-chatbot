<script>
export default {
  props: { context: { type: Object, required: true } },
  setup(props) { return props.context; }
};
</script>
<template>
    <main class="feature-page people-page">

      <header class="page-heading"><div><h1>People</h1><p>{{ totalCount }} members · {{ activeCount }} active · {{ marriedCount }} married</p></div><div class="page-actions"><button class="action-secondary" @click="openImportModal">Import CSV</button><button class="action-primary" @click="openMemberForm()">+ Add member</button></div></header>
      <div class="directory-toolbar sheet">
        <div class="directory-toolbar-top">
          <div class="seg" aria-label="Directory view"><button :class="{on:memberView==='cards'}" :aria-pressed="memberView==='cards'" @click="memberView='cards'">Members</button><button :class="{on:memberView==='families'}" :aria-pressed="memberView==='families'" @click="memberView='families'; if(memberFilter==='archived')memberFilter='all'; selectedIds=[]; selectMode=false">Households</button></div>
          <button class="action-secondary" @click="openFastEntry()">Fast entry</button>
        </div>
        <div class="directory-filter">
          <div class="searchbar"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg><input aria-label="Search members" type="search" v-model="search" placeholder="Search name, family, role…" class="flex-1 min-w-0 bg-transparent"/><button v-if="search" @click="search=''" aria-label="Clear search">Clear</button></div>
          <select v-model="memberFilter" aria-label="Filter members" @change="memberFilter==='archived' && (memberView='cards')"><option value="active">Active</option><option value="all">All non-archived</option><option value="inactive">Inactive / other</option><option value="missingPhoto">Active without photo</option><option value="withPhoto">Active with photo</option><option v-if="can('canDeleteMembers')" value="archived">Archived</option><option value="married">Married</option><option value="youth">Youth</option><option value="pastor">Pastors</option></select>
          <select v-model="sortBy" aria-label="Sort members"><option value="name">Name A–Z</option><option value="birthday">Birthday</option><option value="wedding">Anniversary</option></select>
          <button v-if="memberView==='cards'" class="action-secondary" :aria-pressed="selectMode" @click="selectMode=!selectMode; if(!selectMode) selectedIds=[]">{{ selectMode ? 'Cancel selection' : 'Select members' }}</button>
        </div>
        <div v-if="selectedIds.length && memberView==='cards'" class="batch-bar" role="status"><strong>{{ selectedIds.length }} selected</strong><button class="action-secondary" @click="selectAll">Select all shown</button><button v-if="memberFilter==='archived' && can('canDeleteMembers')" class="action-secondary" @click="bulkAction('restore',true)">Restore selected</button><button v-if="memberFilter!=='archived'" class="action-secondary" @click="bulkAction('active',true)">Set active</button><button v-if="memberFilter!=='archived'" class="action-secondary" @click="bulkAction('active',false)">Set inactive</button><button v-if="can('canDeleteMembers') && memberFilter!=='archived'" class="action-danger" @click="bulkAction('delete',true)">Archive</button><button class="action-secondary" @click="selectedIds=[]">Clear</button></div>
      </div>
      <!-- Shimmering Skeleton Loader for Member Cards -->
      <div v-if="loading && !filteredMembers.length" class="space-y-2.5">
        <div v-for="sk in 4" :key="'skel-' + sk" class="p-3.5 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 flex items-center gap-3 animate-pulse">
          <div class="w-11 h-11 rounded-2xl bg-slate-200 dark:bg-slate-800 flex-shrink-0"></div>
          <div class="flex-1 space-y-2">
            <div class="h-4 bg-slate-200 dark:bg-slate-700/60 rounded-md w-2/5"></div>
            <div class="flex gap-2">
              <div class="h-3.5 bg-slate-200 dark:bg-slate-800 rounded-md w-14"></div>
              <div class="h-3.5 bg-slate-200 dark:bg-slate-800 rounded-md w-16"></div>
              <div class="h-3.5 bg-slate-200 dark:bg-slate-800 rounded-md w-24"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- VIEW A: MEMBER CARDS GRID (Pure High Contrast) -->
      <div v-if="memberView === 'cards'" class="directory-list sheet"><div class="directory-columns"><span>Name / household</span><span>Birthday</span><span>Anniversary</span><span>Actions</span></div>
        <div v-for="g in memberGroups" :key="g.letter || 'all'" class="space-y-1.5">
          <div v-if="g.letter" class="letter-head">{{ g.letter }}</div>
          <div class="list-group">
            <div v-for="m in g.items" :key="m._id" class="member-row">
              <label v-if="selectMode || selectedIds.length" class="pick">
                <input type="checkbox" :value="m._id" v-model="selectedIds" :aria-label="'Select ' + m.name" />
                <span></span>
              </label>

              <span class="avatar" :style="avatarStyle(m.name)" aria-hidden="true">
                <img v-if="m.photo" loading="lazy" :src="photoUrl(m._id)" class="w-full h-full object-cover absolute inset-0" alt="" />
                <span v-if="!m.photo" aria-hidden="true">{{ getInitials(m.name) }}</span>
                <i class="dot" :class="(m.status === 'active' || (m.isActive !== false && m.status !== 'inactive')) ? 'on' : 'off'"></i>
              </span>

              <button class="flex-1 min-w-0 text-left" @click="openMemberForm(m)">
                <span class="flex items-center gap-1.5 min-w-0">
                  <span class="font-bold text-[15px] leading-tight text-slate-900 dark:text-white truncate">{{ m.name }}</span>
                  <span v-if="getRoleBadge(m)" :class="['px-1.5 py-px rounded-md font-extrabold text-[9px] uppercase border flex-shrink-0', getRoleBadge(m).class]">{{ getRoleBadge(m).label }}</span>
                </span>
                <span class="block text-[12px] text-slate-500 dark:text-slate-400 font-medium mt-0.5 truncate">
                  {{ [m.familyName ? m.familyName + ' family' : '', (m.status === 'active' || (m.isActive !== false && m.status !== 'inactive')) ? '' : (m.status || 'Inactive')].filter(Boolean).join(' · ') || (m.role || 'Member') }}
                </span>
              </button>

              <span class="member-date"><small>Birthday</small>{{ (m.dob || m.birthday) ? monthDay(m.dob || m.birthday) : '—' }}</span>
              <span class="member-date"><small>Anniversary</small>{{ m.isMarried && (m.weddingDate || m.wedding) ? monthDay(m.weddingDate || m.wedding) : '—' }}</span>

              <button v-if="m.status==='archived' && can('canDeleteMembers')" class="action-secondary" @click="restoreMember(m._id)">Restore</button><button v-else-if="can('canSendGreetings') && m.isActive!==false" @click="openWishModal(m, 'birthday')" class="action-secondary member-wish" :aria-label="'Wish for ' + m.name" :disabled="selectMode">Wish</button>
            </div>
          </div>
        </div>

        <div v-if="!loading && !dataLoadError && !filteredMembers.length" class="text-center py-12 px-6 rounded-3xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
          <div class="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 mx-auto flex items-center justify-center text-3xl shadow-inner">
            <span></span>
          </div>
          <div>
            <h4 class="text-base font-bold text-slate-800 dark:text-slate-100">
              {{ (search || members.length) ? 'No matching members found' : 'No members yet' }}
            </h4>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs mx-auto">
              {{ search ? `We couldn't find any member matching "${search}". Try adjusting your keywords or clearing the filter.` : 'Start building your church directory by adding your first church member or importing a CSV roster.' }}
            </p>
          </div>
          <div class="flex items-center justify-center gap-2 pt-1">
            <button v-if="search || members.length" @click="search = ''; memberFilter = 'all'" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all">
               Clear Search
            </button>
            <button v-else @click="openMemberForm()" class="btn-brand px-4 py-2 text-xs font-bold shadow-md">
               Add First Member
            </button>
            <button v-if="!members.length" @click="openImportModal" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition-all">
               Import CSV
            </button>
          </div>
        </div>
      </div>

      <!-- VIEW B: GROUPED FAMILY TREE & HOUSEHOLD VIEW -->
      <div v-if="memberView === 'families'" class="household-list">
        <!-- Household Analytics Header -->
        <div class="grid grid-cols-3 gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 text-center">
          <div class="p-2 rounded-xl bg-white dark:bg-surface-dark border border-slate-100 dark:border-slate-700/50 shadow-xs">
            <div class="text-xs text-slate-500 dark:text-slate-400 font-semibold">Households</div>
            <div class="text-lg font-black text-indigo-600 dark:text-indigo-400 mt-0.5"> {{ householdStats.totalHouseholds }}</div>
          </div>
          <div class="p-2 rounded-xl bg-white dark:bg-surface-dark border border-slate-100 dark:border-slate-700/50 shadow-xs">
            <div class="text-xs text-slate-500 dark:text-slate-400 font-semibold">In Families</div>
            <div class="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-0.5"> {{ householdStats.totalInHouseholds }}</div>
          </div>
          <div class="p-2 rounded-xl bg-white dark:bg-surface-dark border border-slate-100 dark:border-slate-700/50 shadow-xs">
            <div class="text-xs text-slate-500 dark:text-slate-400 font-semibold">Avg. Size</div>
            <div class="text-lg font-black text-sky-700 dark:text-sky-400 mt-0.5"> {{ householdStats.avgSize }}</div>
          </div>
        </div>

        <!-- Household Units List -->
        <div v-for="fam in structuredFamilies" :key="fam.name" class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 space-y-3.5 shadow-sm">

          <!-- Family Header -->
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-3">
            <div>
              <div class="flex items-center gap-2">

                <h3 class="font-extrabold text-slate-900 dark:text-white text-base tracking-tight">{{ fam.name }}</h3>
                <span :class="['px-2.5 py-0.5 rounded-full text-xs font-bold border', fam.isUnassigned ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800' : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800']">
                  {{ fam.totalCount }} {{ fam.totalCount === 1 ? 'member' : 'members' }}
                </span>
              </div>
              <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400 mt-1">
                <span v-if="fam.primaryAddress" class="flex items-center gap-1"> {{ fam.primaryAddress }}</span>
                <span v-if="fam.weddingDate || fam.weddingKey" class="flex items-center gap-1 text-pink-600 dark:text-pink-400 font-medium"> Anniversary: {{ fam.weddingDate || fam.weddingKey }}</span>
              </div>
            </div>

            <!-- Header Quick Actions -->
            <div class="flex items-center gap-1.5">
              <button v-if="!fam.isUnassigned" @click="openFastEntry(fam.name)" class="px-2.5 py-1.5 rounded-xl bg-amber-800 hover:bg-amber-900 text-white text-xs font-bold transition-colors flex items-center gap-1 shadow-xs" title="Rapidly enter members into this family">
                <span> Fast Add</span>
              </button>
              <button v-if="!fam.isUnassigned" @click="addFamilyMember(fam.name)" class="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors flex items-center gap-1" title="Add family member">
                <span> Add</span>
              </button>
              <button v-if="fam.primaryPhone" @click="openFamilyWhatsApp(fam.primaryPhone)" class="px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 text-xs font-bold transition-colors flex items-center gap-1" title="WhatsApp Family">
                <span> WhatsApp</span>
              </button>
              <a v-if="fam.primaryPhone" :href="'tel:' + fam.primaryPhone" class="px-2.5 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 text-sky-700 dark:text-sky-300 text-xs font-bold transition-colors flex items-center gap-1" title="Call Household">
                <span> Call</span>
              </a>
            </div>
          </div>

          <!-- Unassigned Roster Notice -->
          <div v-if="fam.isUnassigned" class="p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/40 text-xs text-amber-700 dark:text-amber-300">
             These members do not currently belong to a linked household. Click any profile below to assign them to their family group.
          </div>

          <!-- Structured Family Tree Grid -->
          <div v-if="!fam.isUnassigned" class="space-y-3">

            <!-- Tier 1: Parents / Head of Household & Spouse -->
            <div>
              <div class="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5 flex items-center gap-1">

                <span>Parents & Household Leads</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">

                <!-- Head -->
                <div v-if="fam.head" class="p-3 rounded-xl bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 flex items-center justify-between">
                  <div class="flex items-center gap-2.5 min-w-0 cursor-pointer" role="button" tabindex="0" @keydown.enter.prevent="openMemberForm(fam.head)" @keydown.space.prevent="openMemberForm(fam.head)" @click="openMemberForm(fam.head)">
                    <div class="w-9 h-9 rounded-xl font-bold text-white text-xs flex items-center justify-center flex-shrink-0" :style="avatarStyle(fam.head.name)">
                      {{ getInitials(fam.head.name) }}
                    </div>
                    <div class="truncate">
                      <div class="flex items-center gap-1.5">
                        <span class="font-bold text-slate-900 dark:text-white text-sm truncate">{{ fam.head.name }}</span>
                        <span class="px-1.5 py-0.2 rounded bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">Head</span>
                      </div>
                      <div class="text-[11px] text-slate-500 dark:text-slate-400">{{ fam.head.role || 'Member' }} <span v-if="fam.head.phone">• {{ fam.head.phone }}</span></div>
                    </div>
                  </div>
                  <button v-if="can('canSendGreetings')" @click="openWishModal(fam.head, 'birthday')" class="p-1.5 rounded-lg bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 text-xs font-bold shadow-xs">Wish</button>
                </div>

                <!-- Spouse -->
                <div v-if="fam.spouse" class="p-3 rounded-xl bg-pink-50/40 dark:bg-pink-950/20 border border-pink-100 dark:border-pink-900/40 flex items-center justify-between">
                  <div class="flex items-center gap-2.5 min-w-0 cursor-pointer" role="button" tabindex="0" @keydown.enter.prevent="openMemberForm(fam.spouse)" @keydown.space.prevent="openMemberForm(fam.spouse)" @click="openMemberForm(fam.spouse)">
                    <div class="w-9 h-9 rounded-xl font-bold text-white text-xs flex items-center justify-center flex-shrink-0" :style="avatarStyle(fam.spouse.name)">
                      {{ getInitials(fam.spouse.name) }}
                    </div>
                    <div class="truncate">
                      <div class="flex items-center gap-1.5">
                        <span class="font-bold text-slate-900 dark:text-white text-sm truncate">{{ fam.spouse.name }}</span>
                        <span class="px-1.5 py-0.2 rounded bg-pink-100 dark:bg-pink-900/60 text-pink-700 dark:text-pink-300 text-[10px] font-bold">Spouse</span>
                      </div>
                      <div class="text-[11px] text-slate-500 dark:text-slate-400">{{ fam.spouse.role || 'Member' }} <span v-if="fam.spouse.phone">• {{ fam.spouse.phone }}</span></div>
                    </div>
                  </div>
                  <button v-if="can('canSendGreetings')" @click="openWishModal(fam.spouse, 'wedding')" class="p-1.5 rounded-lg bg-white dark:bg-slate-800 text-pink-600 dark:text-pink-400 hover:bg-pink-50 text-xs font-bold shadow-xs">Wish</button>
                </div>

              </div>
            </div>

            <!-- Tier 2: Children & Dependents -->
            <div v-if="fam.children && fam.children.length > 0">
              <div class="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5 flex items-center gap-1">

                <span>Children & Youth ({{ fam.children.length }})</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-2 border-l-2 border-indigo-200 dark:border-indigo-800/60 ml-2">
                <div v-for="c in fam.children" :key="c._id" class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between">
                  <div class="flex items-center gap-2 min-w-0 cursor-pointer" @click="openMemberForm(c)">
                    <div class="w-8 h-8 rounded-lg font-bold text-white text-xs flex items-center justify-center flex-shrink-0" :style="avatarStyle(c.name)">
                      {{ getInitials(c.name) }}
                    </div>
                    <div class="truncate">
                      <div class="flex items-center gap-1.5">
                        <span class="font-bold text-slate-900 dark:text-white text-sm truncate">{{ c.name }}</span>
                        <span class="text-[10px] px-1.5 py-0.2 rounded bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold">
                          {{ c.gender === 'male' ? ' Son' : ' Daughter' }}
                        </span>
                      </div>
                      <div class="text-[11px] text-slate-500 dark:text-slate-400">
                        <span v-if="computeAge(c.dob) !== null">{{ computeAge(c.dob) }} yrs</span>
                        <span v-else>{{ c.isChild ? 'Child' : 'Youth' }}</span>
                        <span v-if="c.birthday"> •  {{ c.birthday }}</span>
                      </div>
                    </div>
                  </div>
                  <button v-if="can('canSendGreetings')" @click="openWishModal(c, 'birthday')" class="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 text-xs font-bold">Wish</button>
                </div>
              </div>
            </div>

            <!-- Tier 3: Other Household Members / Relatives -->
            <div v-if="fam.others && fam.others.length > 0">
              <div class="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5 flex items-center gap-1">

                <span>Extended Family & Relatives ({{ fam.others.length }})</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-2 border-l-2 border-slate-200 dark:border-slate-800 ml-2">
                <div v-for="o in fam.others" :key="o._id" class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between">
                  <div class="flex items-center gap-2 min-w-0 cursor-pointer" @click="openMemberForm(o)">
                    <div class="w-8 h-8 rounded-lg font-bold text-white text-xs flex items-center justify-center flex-shrink-0" :style="avatarStyle(o.name)">
                      {{ getInitials(o.name) }}
                    </div>
                    <div class="truncate">
                      <div class="font-bold text-slate-900 dark:text-white text-sm truncate">{{ o.name }}</div>
                      <div class="text-[11px] text-slate-500 dark:text-slate-400">{{ o.role || 'Member' }} <span v-if="o.phone">• {{ o.phone }}</span></div>
                    </div>
                  </div>
                  <button v-if="can('canSendGreetings')" @click="openWishModal(o, 'birthday')" class="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 text-xs font-bold">Wish</button>
                </div>
              </div>
            </div>

          </div>

          <!-- Unassigned Members Flat Grid -->
          <div v-else class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div v-for="fm in fam.allMembers" :key="fm._id" class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between">
              <div class="flex items-center gap-2.5 min-w-0 cursor-pointer" role="button" tabindex="0" @keydown.enter.prevent="openMemberForm(fm)" @keydown.space.prevent="openMemberForm(fm)" @click="openMemberForm(fm)">
                <div class="w-8 h-8 rounded-xl font-bold text-white text-xs flex items-center justify-center flex-shrink-0" :style="avatarStyle(fm.name)">
                  {{ getInitials(fm.name) }}
                </div>
                <div class="truncate">
                  <div class="font-bold text-slate-900 dark:text-white text-sm truncate">{{ fm.name }}</div>
                  <div class="text-[11px] text-slate-500 dark:text-slate-400">{{ fm.role || 'Member' }} <span v-if="fm.phone">• {{ fm.phone }}</span></div>
                </div>
              </div>
              <button @click="openMemberForm(fm)" class="px-2 py-1 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 text-xs font-semibold hover:bg-amber-200">Set Family</button>
            </div>
          </div>

        </div>
      </div>

    </main>
</template>
