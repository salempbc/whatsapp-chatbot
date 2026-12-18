<script setup>
import { computed, ref, watch } from 'vue';
import WorkspaceIcon from './WorkspaceIcon.vue';
import { dialogFocus as vDialog } from '../lib/dialog.js';
import { pageGroup, pathForPage } from '../lib/navigation.js';
const props = defineProps({ page: String, items: Array, user: Object, dark: Boolean, offline: Boolean });
const emit = defineEmits(['navigate','search','theme','logout']);
const moreOpen = ref(false);
const collapsed = ref(localStorage.getItem('spbc_sidebar')==='collapsed');
const toggleSidebar=()=>{collapsed.value=!collapsed.value;localStorage.setItem('spbc_sidebar',collapsed.value?'collapsed':'expanded');};
const current = computed(() => props.items.find(item => item.id === pageGroup(props.page)));
const mobileItems = computed(() => props.items.filter(item => ['today','members','events','upcoming'].includes(item.id)));
watch(() => props.page, () => { moreOpen.value = false; });
const go = id => { moreOpen.value = false; emit('navigate', id); };
</script>
<template>
  <div :class="['workspace', {'sidebar-collapsed':collapsed}]">
    <a href="#workspace-content" class="skip-link">Skip to content</a>
    <aside class="workspace-sidebar" aria-label="Workspace navigation">
      <a class="workspace-brand" href="/today" :aria-label="collapsed ? 'Salem PBC home' : undefined" @click.prevent="go('today')">
        <span class="church-mark" aria-hidden="true"></span><span><strong>Salem PBC</strong><small>Church administration</small></span>
      </a>
      <nav class="workspace-nav" aria-label="Main navigation">
        <a v-for="item in items" :key="item.id" :href="item.path" :title="collapsed?item.label:undefined" :aria-label="item.label" :aria-current="pageGroup(page)===item.id ? 'page' : undefined" :class="{ active: pageGroup(page)===item.id }" @click.prevent="go(item.id)">
          <WorkspaceIcon :name="item.icon" /> <span>{{ item.label }}</span>
        </a>
      </nav>
      <div class="workspace-account">
        <span class="account-avatar">{{ (user?.name || user?.role || 'A').slice(0,1).toUpperCase() }}</span>
        <div class="min-w-0"><strong>{{ user?.name || 'Administrator' }}</strong><small>{{ user?.role }}</small></div>
        <button class="workspace-icon-button" @click="emit('logout')" aria-label="Lock session" title="Lock session"><WorkspaceIcon name="logout"/></button>
      </div>
    </aside>
    <div class="workspace-main">
      <header class="workspace-topbar">
        <div class="workspace-location"><button class="workspace-icon-button desktop-sidebar-toggle" :aria-label="collapsed?'Expand navigation':'Collapse navigation'" :aria-expanded="!collapsed" @click="toggleSidebar"><WorkspaceIcon name="sidebar"/></button><span class="church-mark mobile-brand" aria-hidden="true"></span><div><span class="workspace-church-name">Salem PBC</span><span class="workspace-breadcrumb"> / </span><strong>{{ current?.label || 'Workspace' }}</strong></div></div>
        <div class="workspace-actions">
          <span v-if="offline" class="offline-chip">Offline</span>
          <button @click="emit('search')" class="workspace-search"><WorkspaceIcon name="search"/><span>Search</span><kbd aria-hidden="true">Ctrl K</kbd></button>
          <button @click="emit('theme')" class="workspace-icon-button" :aria-label="dark ? 'Switch to light theme' : 'Switch to dark theme'"><WorkspaceIcon :name="dark ? 'sun' : 'moon'"/></button>
          <button @click="emit('logout')" class="workspace-icon-button mobile-lock" aria-label="Lock session"><WorkspaceIcon name="logout"/></button>
        </div>
      </header>
      <div id="workspace-content" class="workspace-content" tabindex="-1"><slot/></div>
    </div>
    <nav class="workspace-mobile-nav" aria-label="Mobile navigation">
      <a v-for="item in mobileItems" :key="item.id" :href="pathForPage(item.id)" :aria-current="pageGroup(page)===item.id ? 'page' : undefined" :class="{ active: pageGroup(page)===item.id }" @click.prevent="go(item.id)"><WorkspaceIcon :name="item.icon"/><span>{{ item.label }}</span></a>
      <button @click="moreOpen=!moreOpen" :aria-expanded="moreOpen" :class="{active: moreOpen || !mobileItems.some(item=>pageGroup(page)===item.id)}"><WorkspaceIcon name="more"/><span>More</span></button>
    </nav>
    <div v-if="moreOpen" class="mobile-menu-backdrop" @click.self="moreOpen=false" @keydown.esc="moreOpen=false">
      <nav class="mobile-menu" role="dialog" aria-modal="true" aria-label="All destinations" v-dialog="() => moreOpen=false"><div class="mobile-menu-head"><strong>Navigation</strong><button @click="moreOpen=false" class="workspace-icon-button" aria-label="Close navigation"><WorkspaceIcon name="close"/></button></div><a v-for="item in items" :key="item.id" :href="item.path" @click.prevent="go(item.id)" :aria-current="pageGroup(page)===item.id?'page':undefined"><WorkspaceIcon :name="item.icon"/>{{ item.label }}</a></nav>
    </div>
  </div>
</template>
