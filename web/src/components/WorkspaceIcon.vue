<script setup>
defineProps({ name: String });
const paths = {
  refresh: 'M20 11a8 8 0 1 0-2 5M20 4v7h-7 M4 13a8 8 0 0 0 2 5',
  check: 'm5 12 4 4L19 6',
  sidebar: 'M3 4h18v16H3z M9 4v16 M13 9l-2 3 2 3',
  overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  people: 'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M21 21v-2a4 4 0 0 0-3-3.9 M16 3.2a4 4 0 0 1 0 7.6',
  calendar: 'M4 5h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1 M16 3v4M8 3v4M3 10h18',
  heart: 'M20.8 8.6c0 4.4-8.8 10.4-8.8 10.4S3.2 13 3.2 8.6a4.8 4.8 0 0 1 8.8-2.7 4.8 4.8 0 0 1 8.8 2.7Z',
  tasks: 'M9 5H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-4 M9 3h6v4H9z M8 14l3 3 5-6',
  reports: 'M4 20V4M4 20h16 M8 16v-4 M12 16V8 M16 16v-6 M20 16V4',
  document: 'M5 3h10l4 4v14H5z M15 3v5h4 M8 12h8M8 16h8',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M10 2h4l.8 3 2.4 1.4 3-.8 2 3.4-2.2 2.2v2.8L22 16l-2 3.4-3-.8-2.2 1.2L14 23h-4l-.8-3.2-2.2-1.2-3 .8L2 16l2.2-2V11L2 8.8l2-3.4 3 .8 2.2-1.4L10 2Z',
  search: 'M21 21l-5-5 M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15',
  moon: 'M20 15.5A8.8 8.8 0 0 1 8.5 4 8.8 8.8 0 1 0 20 15.5Z',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2 M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10',
  logout: 'M10 4H4v16h6 M9 12h12m-4-4 4 4-4 4',
  more: 'M5 12h.01 M12 12h.01 M19 12h.01',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  close: 'm6 6 12 12M18 6 6 18',
  menu: 'M4 6h16M4 12h16M4 18h16'
};
</script>
<template>
  <svg :viewBox="'0 0 24 24'" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="paths[name] || paths.document"/></svg>
</template>
