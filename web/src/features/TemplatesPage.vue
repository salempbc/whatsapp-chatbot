<script>
export default {
  props: { context: { type: Object, required: true } },
  setup(props) { return props.context; }
};
</script>
<template>
<main class="feature-page templates-page">
  <header class="page-heading"><div><h1>Message templates</h1><p>{{ templates.length }} saved templates for birthday and anniversary greetings</p></div><button class="action-primary" @click="openTemplateForm()">+ New template</button></header>
  <section class="sheet">
    <div class="sheet-heading"><h2>Saved messages</h2><button v-if="can('canSendGreetings')" class="action-secondary" @click="currentTab='upcoming'">Open greetings</button></div>
    <div v-if="!templates.length" class="empty-state"><h3>No templates yet</h3><p>Create a message to reuse in future greetings.</p><button class="action-primary" @click="openTemplateForm()">Create template</button></div>
    <div v-else class="template-list">
      <article v-for="t in templates" :key="t._id" class="template-row">
        <div class="template-meta"><span class="status-tag">{{ t.type === 'birthday' ? 'Birthday' : 'Anniversary' }}</span><span class="muted capitalize">{{ t.category }}</span></div>
        <p class="template-message">{{ t.content }}</p>
        <button class="action-secondary" @click="openTemplateForm(t)">Edit template</button>
      </article>
    </div>
  </section>
</main>
</template>
