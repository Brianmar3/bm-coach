// Read-only, reproducible structural audit of every shipped exercise and template.
import { readFileSync, writeFileSync } from 'node:fs';
import { primaryRoutineMuscleGroup } from '../lib/routine-primary-muscle.ts';
import { buildSuggestedTrainingBlocks } from '../lib/suggested-training-blocks.ts';
const catalog=JSON.parse(readFileSync('data/bm-exercise-library.json','utf8'));
const custom=JSON.parse(readFileSync('data/bm-exercise-library-custom.json','utf8'));
const names=new Map();for(const e of catalog){const targets=names.get(e.displayNameEs)||new Set();targets.add(e.targetMuscle);names.set(e.displayNameEs,targets);}
const exercises=catalog.map(e=>({id:e.id,name:e.displayNameEs,target:e.targetMuscle,legacyGroup:e.muscleGroupLabelEs,primaryGroup:primaryRoutineMuscleGroup(e),firstSecondary:e.muscleGroup===e.secondaryMuscles[0],review:[...(e.targetMuscle==='cardiovascular system'?['NON_MUSCULAR_TARGET']:[]),...(names.get(e.displayNameEs).size>1?['SAME_NAME_DIFFERENT_TARGET']:[]),...(e.targetMuscle===e.secondaryMuscles[0]?['PRIMARY_REPEATED_AS_SECONDARY']:[])]}));
const blocks=buildSuggestedTrainingBlocks(catalog).map(b=>({name:b.name,type:b.type,exercises:b.content.exercises.map(e=>({name:e.name,group:e.muscleGroup}))}));
const report={scope:'Structural audit, not an individual anatomical certification. Legacy source remains traceable; only new routine insertion is corrected.',reviewed:catalog.length,customReviewed:custom.length,firstSecondary:exercises.filter(e=>e.firstSecondary).length,legacyDiffersFromTarget:catalog.filter(e=>e.muscleGroup!==e.targetMuscle).length,explicitPrimaryCorrections:['dataset:0085','dataset:1459'],reviewCount:exercises.filter(e=>e.review.length).length,blocksReviewed:blocks.length,exercises,blocks};
writeFileSync('docs/routine-muscle-audit-v2-1.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...report,exercises:undefined,blocks:undefined},null,2));
