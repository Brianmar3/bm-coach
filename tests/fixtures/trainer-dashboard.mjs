// Fictitious data, imported only by tests and the ignored local visual gallery.
export function dashboardFixture(empty = false) {
  return {
    generatedAt:'2026-12-23T15:00:00Z',today:'2026-12-23',
    metrics:{activeStudents:empty?0:37,activeStudentsMonthChange:3,monthIncome:empty?0:920000,monthPaymentCount:empty?0:26,incomeChangePercent:12,pendingCount:6,pendingAmount:200000,overdueCount:4,dueSoonThreeDaysCount:2,estimatedPendingBalance:200000,classesToday:empty?0:6,attendanceClassesToday:empty?0:6,attendanceToday:empty?0:7,attendanceExpectedToday:empty?0:20,attendanceTodayPercentage:empty?0:35,newStudents:3},
    income:empty?[]:Array.from({length:23},(_,i)=>({date:`2026-12-${String(i+1).padStart(2,'0')}`,label:String(i+1),amount:[0,20000,55000,18000,0,42000,12000][i%7],payments:i===1?[{id:'payment-test',studentName:'Alumno de prueba',amount:20000,paidDate:'2026-12-02',billingPeriod:'2026-12'}]:[]})),
    priorities:[],attentionToday:{attentionCount:empty?0:6,overdueCount:empty?0:4,dueSoonCount:empty?0:2,lowActivityStudentCount:empty?0:9,lowActivityStudents:[],completedWorkoutCount:0,completedWorkouts:[],registeredPaymentTotal:54321,registeredPaymentCount:empty?0:2,birthdayCount:0,birthdays:[]},
    ranking:empty?[]:[{studentId:'test-1',studentName:'Alex Ejemplo',points:40},{studentId:'test-2',studentName:'María de Prueba',points:37},{studentId:'test-3',studentName:'Juan Demostración',points:31}],
    todayClasses:empty?[]:[0,1,2].map(i=>({id:`class-test-${i}`,startTime:`0${7+i}:00`,endTime:`${String(8+i).padStart(2,'0')}:00`,name:['Entrenamiento funcional','Movilidad y fuerza','Clase con nombre especialmente largo para probar el ancho'][i],enrolled:15,attendance:i*2,confirmed:i,confirmedStudents:[]})),
    upcomingPayments:[],recentStudents:empty?[]:[{id:'test-1',studentName:'Alex Ejemplo',plan:'3 días por semana',days:3,dueDate:'2026-12-26',status:'AL_DIA'},{id:'test-2',studentName:'María de Prueba',plan:'Plan personalizado',days:2,dueDate:'2026-12-20',status:'VENCIDA'},{id:'test-3',studentName:'Juan Demostración',plan:'',days:2,dueDate:'',status:'SIN_CONFIGURAR'}],
    weeklyAttendance:empty?[]:['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].map((label,i)=>({date:`2026-12-${21+i}`,label,present:[10,6,7,0,0,0,0][i],total:15,percentage:40})),attendanceSummary:{weeklyAverage:empty?0:53,bestDay:empty?'—':'Lun',totalAttendance:empty?0:23},
    upcomingEvents:empty?[]:[{id:'event-test',title:'Encuentro del equipo',type:'EVENT',date:'2026-12-28',time:'18:00',color:'#3B82F6',status:'PENDING'}]
  };
}
