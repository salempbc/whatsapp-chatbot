<script setup>
import { computed } from "vue";
const props=defineProps({title:String,description:String,entries:Array,total:Number});
const rows=computed(()=>(props.entries||[]).map(row=>({label:String(row.label),value:Math.max(0,Number(row.value)||0),tone:row.tone||"default"})));
const denominator=computed(()=>Number.isFinite(props.total)?Math.max(0,props.total):rows.value.reduce((n,row)=>n+row.value,0));
const fraction=value=>denominator.value?Math.min(100,Math.round(value/denominator.value*100)):0;
</script>
<template>
  <section class="sheet distribution-chart">
    <div class="sheet-heading"><div><h2>{{ title }}</h2><p v-if="description" class="muted">{{ description }}</p></div><strong v-if="denominator" class="chart-total">{{ denominator.toLocaleString('en-IN') }}</strong></div>
    <ul v-if="rows.length && denominator" class="distribution-rows">
      <li v-for="row in rows" :key="row.label"><div class="distribution-label"><span>{{ row.label }}</span><strong>{{ row.value.toLocaleString('en-IN') }} <small>{{ fraction(row.value) }}%</small></strong></div><div class="distribution-track" aria-hidden="true"><span :class="'bar-'+row.tone" :style="{width:fraction(row.value)+'%'}"></span></div></li>
    </ul>
    <p v-else class="overview-empty">No records available.</p>
  </section>
</template>
