import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { primaryRoutineMuscleGroup } from '../lib/routine-primary-muscle.ts';
import { buildSuggestedTrainingBlocks } from '../lib/suggested-training-blocks.ts';
import { applyLibraryExerciseSelection, createEmptyRoutineExerciseDraft } from '../lib/routine-exercise-draft.ts';
import { routineSeriesMetrics } from '../lib/routine-metrics.ts';
import type { BMExercise } from '../types/exercise-library.ts';
const catalog=JSON.parse(readFileSync(new URL('../data/bm-exercise-library.json',import.meta.url),'utf8')) as BMExercise[];
const item=(id:string)=>catalog.find(e=>e.id===id)!;
test('todos los registros resuelven un principal desde datos estructurados, no nombres',()=>{
 assert.equal(catalog.length,1324);
 assert.equal(primaryRoutineMuscleGroup(catalog.find(e=>e.targetMuscle==='biceps')!), 'Bíceps');
 for(const e of catalog){assert.ok(primaryRoutineMuscleGroup(e));assert.equal(primaryRoutineMuscleGroup({...e,name:'nombre irrelevante'} as BMExercise),primaryRoutineMuscleGroup(e));}
 for(const [id,group] of [['0150','Espalda'],['0861','Espalda'],['0027','Espalda'],['0289','Pecho'],['0587','Hombros'],['1760','Cuádriceps'],['1459','Isquiotibiales'],['0085','Isquiotibiales']])assert.equal(primaryRoutineMuscleGroup(item('dataset:'+id)),group);
});
test('bloque Espalda programa doce series directas sin duplicarlas en bíceps',()=>{
 const block=buildSuggestedTrainingBlocks(catalog).find(b=>b.name==='Espalda')!;
 const exercises=block.content.exercises.map(e=>({...e,sets:4}));
 const draft={days:[{dayNumber:1,exercises:[],blocks:[{type:'STRENGTH',exercises}]}]};
 let metrics=routineSeriesMetrics(draft);assert.equal(metrics.totalSeries,12);assert.deepEqual(metrics.weeklyDistribution.map(e=>[e.muscleGroup,e.series]),[['Espalda',12]]);
 exercises[0].muscleGroup='Bíceps';metrics=routineSeriesMetrics(draft);assert.equal(metrics.totalSeries,12);assert.equal(metrics.weeklyDistribution.find(e=>e.muscleGroup==='Bíceps')?.series,4);
 for(const type of ['ROUNDS','EMOM','AMRAP','INTERVAL','MOBILITY','FREE'])assert.equal(routineSeriesMetrics({days:[{dayNumber:1,exercises:[],blocks:[{type,rounds:9,durationSeconds:600,exercises}]}]}).totalSeries,0);
});
test('insertar en un destino no modifica la clasificación manual de otro ejercicio',()=>{
 const draft=createEmptyRoutineExerciseDraft(1);const untouched={...draft,clientId:'manual',muscleGroup:'Mi grupo manual',sets:7};
 const updated=applyLibraryExerciseSelection([untouched,{...draft,clientId:'target'}],'target',item('dataset:0150'));
 assert.equal(updated[0],untouched);assert.equal(updated[1].muscleGroup,'Espalda');assert.equal(untouched.muscleGroup,'Mi grupo manual');
});

