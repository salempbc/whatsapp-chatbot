<script setup>
import { onMounted, ref } from 'vue';
const props = defineProps({ api: { type: Function, required: true } });
const drafts = ref([]);
const busy = ref(false);
const error = ref('');
const notice = ref('');
const edits = ref({});
const finalized = draft => ['MARKED_AS_SHARED', 'SKIPPED'].includes(draft.status);
const label = draft => ({ MARKED_AS_SHARED: 'Shared manually', SKIPPED: 'Skipped', EDITED: 'Edited', READY_FOR_REVIEW: 'Ready for review' })[draft.status] || draft.status;
async function run(operation) {
  if (busy.value) return;
  busy.value = true; error.value = ''; notice.value = '';
  try { await operation(); } catch (err) { error.value = err.message || 'The request failed.'; }
  finally { busy.value = false; }
}
function apply(records) {
  drafts.value = Array.isArray(records) ? records : [];
  edits.value = Object.fromEntries(drafts.value.map(d => [d._id, d.text || '']));
}
const reload = () => run(async () => apply(await props.api('/greetings/today')));
function prepare() { return run(async () => { apply(await props.api('/greetings/today/prepare', 'POST')); notice.value = 'Today’s drafts are ready.'; }); }
function update(draft, action) {
  return run(async () => {
    const response = await props.api('/greetings/' + draft._id + '/' + action, action === 'text' ? 'PUT' : 'POST', action === 'text' ? {text: edits.value[draft._id]} : null);
    const index = drafts.value.findIndex(d => d._id === draft._id);
    drafts.value[index] = response.greeting;
    edits.value[draft._id] = response.greeting.text;
    notice.value = action === 'shared' ? 'Recorded as shared manually.' : 'Greeting updated.';
  });
}
function copy(draft) { return run(async () => { await navigator.clipboard.writeText(edits.value[draft._id]); notice.value = 'Copied. Paste it into WhatsApp yourself.'; }); }
onMounted(reload);
</script>
<template>
  <section class="overview-panel greeting-review">
    <div class="overview-panel-head"><div><h2>Today’s greeting review</h2><p>Prepare, check and copy greetings before posting manually to WhatsApp.</p></div><button class="workspace-primary" :disabled="busy" @click="prepare">Prepare drafts</button></div>
    <p v-if="error" role="alert" class="text-rose-600 text-sm">{{ error }}</p>
    <p v-if="notice" role="status" class="text-sm">{{ notice }}</p>
    <p v-if="busy && !drafts.length" role="status" class="overview-empty">Loading greeting drafts…</p>
    <p v-else-if="!drafts.length" class="overview-empty">No prepared drafts for today.</p>
    <div v-for="draft in drafts" :key="draft._id" class="greeting-draft">
      <div class="flex flex-wrap justify-between gap-2"><strong>{{ draft.memberName }} · {{ draft.type === 'wedding' ? 'Anniversary' : 'Birthday' }}</strong><span class="text-xs">{{ label(draft) }}</span></div>
      <div v-if="draft.hasPhoto" class="portrait-preview">
        <img :src="'/api/members/'+draft.memberId+'/photo?purpose=greeting'" alt="Member portrait" />
        <div class="flex flex-col gap-2"><a :href="'/api/members/'+draft.memberId+'/photo?purpose=greeting'" download class="action-secondary">Download photo</a><span class="muted text-xs">{{ draft.portraitSentAt ? 'Sent to admin Telegram' : draft.portraitError || 'Photo ready for review' }}</span></div>
      </div>
      <label :for="'greeting-' + draft._id" class="text-xs">Greeting text</label>
      <textarea :id="'greeting-' + draft._id" v-model="edits[draft._id]" :readonly="finalized(draft)" maxlength="12000" rows="5"></textarea>
      <div class="flex flex-wrap gap-2">
        <button class="overview-link" :disabled="busy" @click="copy(draft)">Copy text</button>
        <template v-if="!finalized(draft)">
          <button class="overview-link" :disabled="busy || edits[draft._id] === draft.text || !edits[draft._id].trim()" @click="update(draft,'text')">Save edit</button>
          <button class="workspace-primary" :disabled="busy || edits[draft._id] !== draft.text" @click="update(draft,'shared')">Mark as shared</button>
          <button class="overview-link" :disabled="busy" @click="update(draft,'skip')">Skip</button>
        </template>
      </div>
    </div>
  </section>
</template>
<style scoped>
.greeting-draft { display:grid; gap:8px; padding:16px 0; border-top:1px solid var(--workspace-border,#dce4df); }
.greeting-draft textarea { width:100%; padding:10px; border:1px solid #a6b5ae; background:transparent; border-radius:8px; resize:vertical; }
.greeting-review button:disabled { opacity:.55; cursor:not-allowed; }
@media(max-width:480px) { .greeting-review .overview-panel-head { flex-wrap:wrap; } }
</style>
