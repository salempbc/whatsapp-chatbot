<script>
import GreetingReview from "../components/GreetingReview.vue";
export default {
  components: { GreetingReview },
  props: { context: { type: Object, required: true } },
  setup(props) { return props.context; }
};
</script>
<template>
<main class="feature-page greetings-page">
  <header class="page-heading"><div><h1>Greetings</h1><p>Prepare today’s wishes and look ahead 30 days.</p></div><div class="page-actions"><button class="action-secondary" @click="loadData()">Refresh</button><button v-if="can('canManageTemplates')" class="action-secondary" @click="currentTab='templates'">Message templates</button></div></header>
  <GreetingReview :api="apiCall" />
  <div class="greeting-columns">
    <section class="sheet" v-for="group in [{key:'birthdays',label:'Birthdays',type:'birthday'},{key:'weddings',label:'Wedding anniversaries',type:'wedding'}]" :key="group.key">
      <div class="sheet-heading"><h2>{{ group.label }}</h2><span class="muted">{{ upcomingEvents?.[group.key]?.length || 0 }} upcoming</span></div>
      <div v-if="!upcomingEvents?.[group.key]?.length" class="empty-state compact"><p>No {{ group.label.toLowerCase() }} in the next 30 days.</p></div>
      <div v-for="(entry,index) in (upcomingEvents?.[group.key] || [])" :key="entry?.member?._id || index" class="greeting-row">
        <span class="date-block" :class="{'is-today': entry.isToday}">{{ entry.isToday ? 'Today' : monthDay(entry.mmdd) || entry.mmdd }}</span>
        <img class="celebration-thumb" v-if="entry?.member?.hasPhoto" loading="lazy" :src="photoUrl(entry.member._id)+'?purpose=greeting'" alt="" /><div class="greeting-person"><strong>{{ entry?.member?.name || 'Member' }}<template v-if="group.type==='wedding' && entry?.member?.spouseName"> &amp; {{ entry.member.spouseName }}</template></strong><small>{{ entry?.member?.role || 'Member' }} · {{ entry?.member?.hasPhoto ? 'Photo ready' : 'No greeting photo' }}</small></div>
        <button v-if="entry?.member" class="action-secondary" @click="openWishModal(entry.member, group.type)">Prepare wish</button>
      </div>
    </section>
  </div>
</main>
</template>
