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
          <div class="flex items-center gap-2">
            <h2 class="text-xl font-bold text-slate-900 dark:text-white">{{ form._id ? '✏️ Edit Member' : '➕ Add Member' }}</h2>
            <button v-if="!form._id" @click="openFastEntry(form.familyName)" class="px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-xs font-bold hover:bg-amber-200 transition-colors flex items-center gap-1">
              <span>⚡ Switch to Fast Entry</span>
            </button>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400">Fill in church member profile</p>
        </div>
        <button @click="currentTab = 'members'" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold hover:bg-slate-200 flex items-center justify-center">✕</button>
      </div>

      <div class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 space-y-3.5 shadow-sm">
        <h3 class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">👤 Personal Information</h3>
        <div>
          <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Full Name *</label>
          <input type="text" v-model="form.name" placeholder="e.g. Bro. David Solomon" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Gender *</label>
            <select v-model="form.gender" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none">
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </div>
          <div>
            <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Role / Designation</label>
            <input type="text" v-model="form.role" list="role-options" placeholder="e.g. Deacon" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <div class="flex items-center justify-between">
              <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Date of Birth</label>
              <span v-if="!form.dob && form.birthday" class="text-[10px] font-bold text-amber-600 dark:text-amber-400">Recorded: {{ form.birthday }}</span>
            </div>
            <input type="date" v-model="form.dob" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
            <div class="mt-1 flex items-center justify-between text-[11px]">
              <span v-if="form.dob && getAge(form.dob) !== null" class="text-slate-400 font-medium">Age: {{ getAge(form.dob) }} yrs</span>
              <label class="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-slate-600 dark:text-slate-400 ml-auto">
                <input type="checkbox" v-model="form.isChild" class="w-3.5 h-3.5 rounded text-indigo-600" /> Child / Youth (&lt;18)
              </label>
            </div>
          </div>
          <div>
            <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Family Group Name</label>
            <input type="text" v-model="form.familyName" placeholder="e.g. Kumar Family" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Contact Phone</label>
            <input type="tel" v-model="form.phone" placeholder="+91 98765 43210" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
          </div>
          <div>
            <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Ministry / Dept</label>
            <input type="text" v-model="form.ministry" placeholder="e.g. Worship, Youth" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
          </div>
        </div>

        <div>
          <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Profile Photo / Document Attachment</label>
          <div class="mt-1 flex items-center gap-3">
            <div v-if="form.photo" class="w-12 h-12 rounded-xl overflow-hidden border border-indigo-300 flex-shrink-0 bg-slate-100 flex items-center justify-center">
              <img :src="form.photo" class="w-full h-full object-cover" />
            </div>
            <input type="file" @change="handlePhotoFileInput" accept="image/*,.pdf,.doc,.docx" class="block w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 dark:file:bg-indigo-950/60 dark:file:text-indigo-300" />
          </div>
        </div>

        <div>
          <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Residential Address</label>
          <input type="text" v-model="form.address" placeholder="Street, Area, Salem" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
        </div>
      </div>

      <!-- Marriage Section -->
      <div class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 space-y-3 shadow-sm">
        <label class="flex items-center justify-between cursor-pointer">
          <div>
            <div class="text-sm font-bold text-slate-900 dark:text-white">💍 Married?</div>
            <div class="text-xs text-slate-500 dark:text-slate-400">Enable wedding anniversary celebrations</div>
          </div>
          <input type="checkbox" v-model="form.isMarried" class="ios-switch" />
        </label>
        <div v-if="form.isMarried" class="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div>
            <div class="flex items-center justify-between">
              <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Wedding Date</label>
              <span v-if="!form.weddingDate && form.wedding" class="text-[10px] font-bold text-rose-600 dark:text-rose-400">Recorded: {{ form.wedding }}</span>
            </div>
            <input type="date" v-model="form.weddingDate" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Spouse Name</label>
              <input type="text" v-model="form.spouseName" placeholder="Spouse's Name" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
            </div>
            <div>
              <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Spouse Gender</label>
              <select v-model="form.spouseGender" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none">
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <!-- Lifecycle Status & Archive Section -->
      <div class="p-4 rounded-2xl bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 space-y-3 shadow-sm">
        <h3 class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">🏷️ Lifecycle Status</h3>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Status</label>
            <select v-model="form.status" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none">
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="transferred">Transferred</option>
              <option value="deceased">Deceased</option>
              <option v-if="can('canDeleteMembers')" value="archived">Archived</option>
            </select>
          </div>
          <div>
            <label class="text-xs font-bold text-slate-700 dark:text-slate-300">Membership Date</label>
            <input type="date" v-model="form.membershipDate" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
          </div>
        </div>
      </div>

      <div class="flex gap-2">
        <button @click="saveMember" class="btn-brand flex-1 py-3.5 text-sm shadow-md" :disabled="saving">
          <span v-if="saving">⏳ Saving...</span>
          <span v-else>💾 Save Member Profile</span>
        </button>
        <button v-if="form._id && can('canDeleteMembers')" @click="archiveMember(form._id)" class="px-4 py-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 font-bold hover:bg-rose-100 text-sm border border-rose-200 dark:border-rose-800">
          📦 Archive
        </button>
      </div>
    </main>
</template>
