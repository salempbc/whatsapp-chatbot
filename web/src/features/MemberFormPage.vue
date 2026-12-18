<script>
export default {
  props: { context: { type: Object, required: true } },
  setup(props) { return props.context; }
};
</script>
<template>
    <main class="feature-page editor-page member-editor-page">
      <header class="page-heading"><div><h1>{{ form._id ? 'Edit member' : 'Add member' }}</h1><p>Personal and household details</p></div><div class="page-actions"><button v-if="!form._id" class="action-secondary" @click="openFastEntry(form.familyName)">Fast entry</button><button class="action-secondary" @click="currentTab='members'">Cancel</button></div></header>

      <div class="sheet form-sheet">
        <h3 class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider"> Personal Information</h3>
        <div>
          <label for="memberformpage-form-name" class="text-xs font-bold text-slate-700 dark:text-slate-300">Full Name *</label>
          <input id="memberformpage-form-name" type="text" v-model="form.name" placeholder="e.g. Bro. David Solomon" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="memberformpage-form-gender" class="text-xs font-bold text-slate-700 dark:text-slate-300">Gender *</label>
            <select id="memberformpage-form-gender" v-model="form.gender" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none">
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </div>
          <div>
            <label for="memberformpage-form-role" class="text-xs font-bold text-slate-700 dark:text-slate-300">Role / Designation</label>
            <input id="memberformpage-form-role" type="text" v-model="form.role" list="role-options" placeholder="e.g. Deacon" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <div class="flex items-center justify-between">
              <label for="member-dob" class="text-xs font-bold text-slate-700 dark:text-slate-300">Date of birth</label>
              <span v-if="!form.dob && form.birthday" class="text-[10px] font-bold text-amber-600 dark:text-amber-400">Recorded: {{ form.birthday }}</span>
            </div>
            <input id="member-dob" type="date" v-model="form.dob" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
            <div class="mt-1 flex items-center justify-between text-[11px]">
              <span v-if="form.dob && getAge(form.dob) !== null" class="text-slate-400 font-medium">Age: {{ getAge(form.dob) }} yrs</span>
              <label class="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-slate-600 dark:text-slate-400 ml-auto">
                <input type="checkbox" v-model="form.isChild" class="w-3.5 h-3.5 rounded text-indigo-600" /> Child / Youth (&lt;18)
              </label>
            </div>
          </div>
          <div>
            <label for="memberformpage-form-familyName" class="text-xs font-bold text-slate-700 dark:text-slate-300">Family Group Name</label>
            <input id="memberformpage-form-familyName" type="text" v-model="form.familyName" placeholder="e.g. Kumar Family" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="memberformpage-form-phone" class="text-xs font-bold text-slate-700 dark:text-slate-300">Contact Phone</label>
            <input id="memberformpage-form-phone" type="tel" v-model="form.phone" placeholder="+91 98765 43210" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
          </div>
          <div>
            <label for="memberformpage-form-ministry" class="text-xs font-bold text-slate-700 dark:text-slate-300">Ministry / Dept</label>
            <input id="memberformpage-form-ministry" type="text" v-model="form.ministry" placeholder="e.g. Worship, Youth" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
          </div>
        </div>

        <div>
          <label for="member-photo" class="text-xs font-bold text-slate-700 dark:text-slate-300">Profile photo</label>
          <div class="mt-1 flex items-center gap-3">
            <div v-if="form.photo" class="w-20 h-20 rounded-lg overflow-hidden border border-indigo-300 flex-shrink-0 bg-slate-100 flex items-center justify-center">
              <img alt="" :src="form.photo.startsWith('data:image/') ? form.photo : photoUrl(form._id)" class="w-full h-full object-cover" />
            </div>
            <input id="member-photo" type="file" @change="handlePhotoFileInput" accept="image/jpeg,image/png,image/webp" class="block w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 dark:file:bg-indigo-950/60 dark:file:text-indigo-300" />
          </div>
          <div class="flex flex-wrap items-center gap-3 mt-3">
            <button v-if="form.photo" type="button" class="action-secondary" @click="form.photo='';">Remove photo</button>
            <label class="flex items-center gap-2 text-sm"><input type="checkbox" v-model="form.photoForGreetings" /> Include photo in private birthday and anniversary greetings</label>
          </div>
          <p class="muted text-xs mt-2">Upload an approved portrait. Save the profile to apply changes. Photos are never automatically posted to WhatsApp or groups.</p>
        </div>

        <div>
          <label for="memberformpage-form-address" class="text-xs font-bold text-slate-700 dark:text-slate-300">Residential Address</label>
          <input id="memberformpage-form-address" type="text" v-model="form.address" placeholder="Street, Area, Salem" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
        </div>
      </div>

      <!-- Marriage Section -->
      <div class="sheet form-sheet">
        <label class="flex items-center justify-between cursor-pointer">
          <div>
            <div class="text-sm font-bold text-slate-900 dark:text-white"> Married?</div>
            <div class="text-xs text-slate-500 dark:text-slate-400">Enable wedding anniversary celebrations</div>
          </div>
          <input type="checkbox" v-model="form.isMarried" class="ios-switch" />
        </label>
        <div v-if="form.isMarried" class="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div>
            <div class="flex items-center justify-between">
              <label for="member-wedding" class="text-xs font-bold text-slate-700 dark:text-slate-300">Wedding date</label>
              <span v-if="!form.weddingDate && form.wedding" class="text-[10px] font-bold text-rose-600 dark:text-rose-400">Recorded: {{ form.wedding }}</span>
            </div>
            <input id="member-wedding" type="date" v-model="form.weddingDate" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="memberformpage-form-spouseName" class="text-xs font-bold text-slate-700 dark:text-slate-300">Spouse Name</label>
              <input id="memberformpage-form-spouseName" type="text" v-model="form.spouseName" placeholder="Spouse's Name" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
            </div>
            <div>
              <label for="memberformpage-form-spouseGender" class="text-xs font-bold text-slate-700 dark:text-slate-300">Spouse Gender</label>
              <select id="memberformpage-form-spouseGender" v-model="form.spouseGender" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none">
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <!-- Lifecycle Status & Archive Section -->
      <div class="sheet form-sheet">
        <h3 class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider"> Lifecycle Status</h3>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="memberformpage-form-status" class="text-xs font-bold text-slate-700 dark:text-slate-300">Status</label>
            <select id="memberformpage-form-status" v-model="form.status" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none">
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="transferred">Transferred</option>
              <option value="deceased">Deceased</option>
              <option v-if="can('canDeleteMembers')" value="archived">Archived</option>
            </select>
          </div>
          <div>
            <label for="memberformpage-form-membershipDate" class="text-xs font-bold text-slate-700 dark:text-slate-300">Membership Date</label>
            <input id="memberformpage-form-membershipDate" type="date" v-model="form.membershipDate" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none" />
          </div>
        </div>
      </div>

      <section v-if="settings.customFields?.length" class="sheet form-sheet">
        <h2>Additional member information</h2>
        <div v-for="field in settings.customFields" :key="field.id">
          <label :for="'member-custom-'+field.id" class="text-xs font-bold">{{ field.label }}</label>
          <input :id="'member-custom-'+field.id" v-model="form.customData[field.id]" :type="field.type" class="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm" />
        </div>
      </section>
      <div class="form-actions">
        <button @click="saveMember" class="btn-brand flex-1 py-3.5 text-sm shadow-md" :disabled="saving">
          <span v-if="saving">⏳ Saving...</span>
          <span v-else> Save member</span>
        </button>
        <button v-if="form._id && form.status==='archived' && can('canDeleteMembers')" @click="restoreMember(form._id)" class="action-secondary">Restore</button>
        <button v-else-if="form._id && can('canDeleteMembers')" @click="archiveMember(form._id)" class="px-4 py-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 font-bold hover:bg-rose-100 text-sm border border-rose-200 dark:border-rose-800">
           Archive
        </button>
      </div>
    </main>
</template>
