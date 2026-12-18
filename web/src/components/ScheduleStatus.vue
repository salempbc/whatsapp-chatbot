<script setup>
import { computed } from "vue";
const props=defineProps({ value:Object });
const labels={completed:"Completed",recorded:"Previously recorded",scheduled:"Scheduled",due:"Due",running:"In progress",retry_pending:"Retry pending"};
const jobs=computed(()=>Array.isArray(props.value?.jobs)?props.value.jobs:[]);
const completionTime=job=>job.completedAt?new Intl.DateTimeFormat("en-IN",{hour:"2-digit",minute:"2-digit",hour12:true,timeZone:"Asia/Kolkata"}).format(new Date(job.completedAt)):"";
</script>
<template>
  <div class="job-list">
    <p v-if="!jobs.length" class="muted p-4">Schedule status is unavailable.</p>
    <div v-for="job in jobs" :key="job.name" class="job-row">
      <div><strong>{{ job.name==='morning'?'Morning review':'Evening reminder' }}</strong><small>{{ job.dueTime }} IST<span v-if="completionTime(job)"> · Finished {{ completionTime(job) }}</span></small></div>
      <span :class="['state-label','state-'+job.status]">{{ labels[job.status] || 'Unknown' }}</span>
    </div>
    <p v-if="jobs.length" class="schedule-note">Missed jobs are checked on startup and every {{ value.recoveryIntervalMinutes }} minutes while the service is running.</p>
  </div>
</template>
