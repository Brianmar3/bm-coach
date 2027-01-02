import { BmRoutineIcon } from '@/componentes/icons';
import type { ClassBaseRoutineDraft as Draft } from '@/lib/class-template-base';
type Block = Draft['days'][number]['blocks'][number];

export function RoutineExerciseCompactSummary({ block, exercise }: { block: Block; exercise: Block['exercises'][number] }) {
  const strength = block.type === 'STRENGTH';
  const target = exercise.targetType === 'TIME' || exercise.targetType === 'REST'
    ? `${exercise.targetSeconds ?? block.workSeconds ?? '—'} s`
    : exercise.targetType === 'DISTANCE' ? exercise.targetDistance || '—'
    : strength ? exercise.repetitions || '—' : exercise.targetRepetitions || 'Libre';
  const rest = exercise.restSeconds ?? (strength ? null : block.restSeconds);
  return <span className="routine-exercise-compact"><span className="routine-exercise-compact-name"><BmRoutineIcon size={22}/><span><strong>{exercise.order}. {exercise.name || 'Ejercicio sin nombre'}</strong><small>{[exercise.muscleGroup, exercise.equipment].filter(Boolean).join(' · ')}</small></span></span>
    <span className="routine-exercise-compact-values">{(strength ? [['Series', exercise.sets],['Reps',target],['Descanso',rest === null ? '—' : `${rest} s`]] : [['Objetivo',target],['Descanso',rest === null ? '—' : `${rest} s`]]).map(([label,value])=><span key={label}><small>{label}</small><strong>{value}</strong></span>)}</span>
  </span>;
}
