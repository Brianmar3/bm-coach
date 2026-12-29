import type { PaymentAccountStatus } from "@/types/gestion";
import type { DashboardCompletedWorkout } from "@/lib/dashboard-workout-priority";
import type { DashboardBirthday } from "@/lib/dashboard-read-model";

export type DashboardPriority = {
  id: string;
  label: string;
  count: number;
  href: string;
  tone: "danger" | "warning" | "gold" | "info" | "neutral";
};

export type DashboardLowActivityStudent = {
  studentId: string;
  studentName: string;
  serviceType: "CLASSES" | "MIXED";
  phoneNormalized: string;
  phoneState: "missing" | "invalid" | "valid";
  lastAttendanceDate: string | null;
  daysSinceLastAttendance: number | null;
  weeklyFrequency: number;
};

export type DashboardData = {
  financialAsOf?: string;
  financialTimeZone?: string;
  generatedAt: string;
  today: string;
  metrics: {
    activeStudents: number;
    activeStudentsMonthChange: number;
    monthIncome: number;
    pendingThisMonth?: number | null;
    pendingMissingCount?: number;
    monthPaymentCount: number;
    incomeChangePercent: number | null;
    pendingCount: number;
    pendingAmount: number;
    overdueCount: number;
    dueSoonThreeDaysCount: number;
    estimatedPendingBalance: number | null;
    classesToday: number;
    attendanceClassesToday: number;
    attendanceToday: number;
    attendanceExpectedToday: number;
    attendanceTodayPercentage: number;
    newStudents: number;
  };
  income: Array<{ date: string; label: string; amount: number; payments?: Array<{ id: string; studentName: string; amount: number; paidDate: string; billingPeriod: string | null }> }>;
  priorities: DashboardPriority[];
  attentionToday: {
    opinionsToday?: { total: number; improve: number };
    attentionCount: number;
    overdueCount: number;
    dueSoonCount: number;
    lowActivityStudentCount: number;
    lowActivityStudents: DashboardLowActivityStudent[];
    completedWorkoutCount: number;
    completedWorkouts: DashboardCompletedWorkout[];
    registeredPaymentTotal: number;
    registeredPaymentCount: number;
    birthdayCount: number;
    birthdays: DashboardBirthday[];
  };
  ranking: Array<{
    studentId: string;
    studentName: string;
    points: number;
  }>;
  todayClasses: Array<{
    id: string;
    startTime: string;
    endTime: string;
    name: string;
    enrolled: number;
    attendance: number;
    confirmed: number;
    confirmedStudents: string[];
  }>;
  upcomingPayments: Array<{
    studentId: string;
    studentName: string;
    plan: string;
    dueDate: string;
    amount: number;
    status: PaymentAccountStatus;
  }>;
  recentStudents: Array<{
    id: string;
    studentName: string;
    plan: string;
    days: number | null;
    dueDate: string;
    status: PaymentAccountStatus;
  }>;
  weeklyAttendance: Array<{
    date: string;
    label: string;
    present: number;
    total: number;
    percentage: number;
  }>;
  attendanceSummary: {
    weeklyAverage: number;
    bestDay: string;
    totalAttendance: number;
  };
  upcomingEvents: Array<{
    id: string;
    title: string;
    type: string;
    date: string;
    time: string;
    color: string;
    status: string;
  }>;
};
