<script>
export default {
  props: { context: { type: Object, required: true } },
  setup(props) { return props.context; }
};
</script>
<template>
    <main class="space-y-4">
      <!-- Fast Header -->
      <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div class="flex items-center gap-2">
            <span class="text-xl">⚡</span>
            <h2 class="text-xl font-black text-slate-900 dark:text-white tracking-tight">Speed Registration</h2>
            <span class="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 text-[11px] font-extrabold">Fast Mode</span>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Rapid continuous entry for families and attendees</p>
        </div>
        <button @click="currentTab = 'members'" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold hover:bg-slate-200 flex items-center justify-center">✕</button>
      </div>

      <!-- Mode & Session Sticky Bar -->
      <div class="p-3 rounded-2xl bg-gradient-to-r from-amber-500/10 via-indigo-500/10 to-sky-500/10 dark:from-amber-950/30 dark:via-indigo-950/30 dark:to-sky-950/30 border border-amber-300/40 dark:border-amber-700/40 flex items-center justify-between gap-2 shadow-xs">
        <label class="flex items-center gap-2 cursor-pointer select-none">
          <input type="checkbox" v-model="retainHousehold" class="w-4 h-4 rounded text-amber-600 focus:ring-amber-500" />
          <span class="text-xs font-bold text-slate-800 dark:text-slate-200">
            🔗 Retain Family & Address for next member
          </span>
        </label>
        <span class="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold border border-slate-200/80 dark:border-slate-700 shadow-2xs whitespace-nowrap">
          🔥 {{ fastSessionMembers.length }} added
        </span>
      </div>

      <!-- Main Input Card -->
      <div class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 space-y-4 shadow-sm">

        <!-- Field 1: Full Name with Prefix Shortcuts -->
        <div>
          <div class="flex items-center justify-between mb-1">
            <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Full Name *</label>
            <div class="flex items-center gap-1">
              <button type="button" @click="setFastPrefix('Bro.')" class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 text-[11px] font-bold">Bro.</button>
              <button type="button" @click="setFastPrefix('Sis.')" class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 text-[11px] font-bold">Sis.</button>
              <button type="button" @click="setFastPrefix('Pastor')" class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 text-[11px] font-bold">Pastor</button>
              <button type="button" @click="setFastPrefix('Master')" class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 text-[11px] font-bold">Master</button>
            </div>
          </div>
          <input id="fast-name-input" type="text" v-model="fastForm.name" @keydown.enter.prevent="saveFastMember(true)" placeholder="e.g. Bro. David Solomon" class="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white font-medium text-base focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-inner" />
        </div>

        <!-- Field 2: 1-Tap Gender Selector & Quick Role -->
        <div class="space-y-2">
          <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Gender *</label>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" @click="fastForm.gender = 'male'" :class="['py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all border', fastForm.gender === 'male' ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700']">
              <span>👨</span>
              <span>Male / புருஷன் / சகோதரர்</span>
            </button>
            <button type="button" @click="fastForm.gender = 'female'" :class="['py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all border', fastForm.gender === 'female' ? 'bg-pink-600 text-white border-pink-600 shadow-sm' : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700']">
              <span>👩</span>
              <span>Female / மனைவி / சகோதரி</span>
            </button>
          </div>
        </div>

        <!-- Quick Role Chips -->
        <div>
          <label class="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 block">Ministry Role</label>
          <div class="flex flex-wrap gap-1.5">
            <button v-for="r in existingRoles" :key="r" type="button" @click="setFastRole(r)" :class="['px-2.5 py-1 rounded-lg text-xs font-semibold transition-all border', fastForm.role === r ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-xs' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200']">
              {{ r }}
            </button>
          </div>
        </div>

        <!-- Field 3: Family Group Name with Suggestions -->
        <div>
          <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Family Group Name (Household)</label>
          <input type="text" v-model="fastForm.familyName" list="fast-existing-families" placeholder="e.g. Paulraj Family" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" />
          <datalist id="fast-existing-families">
            <option v-for="fn in existingFamilies" :key="fn" :value="fn">{{ fn }}</option>
          </datalist>
        </div>

        <!-- Field 4: Age or Date of Birth -->
        <div class="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/60">
          <div>
            <label class="text-xs font-bold text-slate-700 dark:text-slate-300">⚡ Quick Age</label>
            <input type="number" v-model="fastForm.ageEstimate" @input="handleAgeEstimateChange" placeholder="e.g. 25" min="0" max="120" class="w-full mt-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500" />
            <span class="text-[10px] text-slate-400 mt-0.5 block">{{ fastForm.birthYear ? "Approx. birth year: " + fastForm.birthYear : "Does not create a birthday" }}</span>
          </div>
          <div>
            <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Date of Birth</label>
            <input type="date" v-model="fastForm.dob" class="w-full mt-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" />
            <span class="text-[10px] text-slate-400 mt-0.5 block">{{ fastForm.isChild ? '👶 Child/Youth flag ON' : 'Adult' }}</span>
          </div>
        </div>

        <!-- Field 5: Contact Phone & Residential Address -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Contact Phone</label>
            <input type="tel" v-model="fastForm.phone" placeholder="+91 98765 43210" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
          </div>
          <div>
            <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Residential Address</label>
            <input type="text" v-model="fastForm.address" placeholder="e.g. 14 Church St, Salem" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
          </div>
        </div>

        <!-- Field 6: Marriage Toggle & Spouse -->
        <div class="pt-2 border-t border-slate-100 dark:border-slate-800">
          <label class="flex items-center justify-between cursor-pointer select-none">
            <span class="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <span>💍</span>
              <span>Married Member</span>
            </span>
            <input type="checkbox" v-model="fastForm.isMarried" class="ios-switch" />
          </label>

          <div v-if="fastForm.isMarried" class="grid grid-cols-2 gap-3 mt-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
            <div>
              <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Spouse Name</label>
              <input type="text" v-model="fastForm.spouseName" placeholder="Spouse's Name" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
            </div>
            <div>
              <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Wedding Date</label>
              <input type="date" v-model="fastForm.weddingDate" class="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
            </div>
          </div>
        </div>

      </div>

      <!-- Action Buttons Bar -->
      <div class="flex gap-2">
        <button @click="saveFastMember(true)" class="flex-1 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black text-sm shadow-md transition-all flex items-center justify-center gap-2" :disabled="fastSaving">
          <span>⚡</span>
          <span>{{ fastSaving ? 'Saving...' : 'Save & Add Next (Ctrl+Enter)' }}</span>
        </button>
        <button @click="saveFastMember(false)" class="px-5 py-3.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-sm shadow-md transition-all" :disabled="fastSaving">
          <span>💾 Save & Done</span>
        </button>
      </div>

      <!-- Live Session Tray: Members Added in This Session -->
      <div v-if="fastSessionMembers.length > 0" class="p-3.5 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 space-y-2.5 shadow-sm">
        <div class="flex items-center justify-between">
          <div class="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <span>✅</span>
            <span>Added in this session ({{ fastSessionMembers.length }})</span>
          </div>
          <span class="text-[11px] text-slate-400">Click to view/edit</span>
        </div>
        <div class="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
          <div v-for="sm in fastSessionMembers" :key="sm._id" @click="openMemberForm(sm)" class="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 flex items-center gap-2 flex-shrink-0 cursor-pointer hover:border-indigo-400 transition-colors">
            <div class="w-6 h-6 rounded-lg font-bold text-white text-[10px] flex items-center justify-center" :style="avatarStyle(sm.name)">
              {{ getInitials(sm.name) }}
            </div>
            <div>
              <div class="font-bold text-slate-900 dark:text-white text-xs whitespace-nowrap">{{ sm.name }}</div>
              <div class="text-[10px] text-slate-400">{{ sm.role || 'Member' }} <span v-if="sm.familyName">• {{ sm.familyName }}</span></div>
            </div>
          </div>
        </div>
      </div>
    </main>
</template>
