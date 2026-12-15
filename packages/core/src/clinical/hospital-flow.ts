import type { ClinicalSeverity, ClinicalText } from './types';

/**
 * NABD Hospital Flow Intelligence
 *
 * Deterministic operational analytics for the appointment/queue, laboratory,
 * imaging, and documentation flow that NABD actually records. It intentionally
 * does not invent admissions, bed occupancy, or emergency triage data: those
 * require a bed/ED module that is not connected yet.
 */

export type FlowAppointment = {
  id: string;
  status: string;
  startAt: Date | string;
  endAt: Date | string;
  doctorProfileId: string;
  doctorName?: string | null;
  branchId: string;
  branchName?: string | null;
};

export type FlowEncounter = {
  id: string;
  status: string;
  createdAt: Date | string;
  signedAt?: Date | string | null;
  appointmentId?: string | null;
};

export type FlowOrder = {
  id: string;
  status: string;
  orderedAt: Date | string;
  resultedAt?: Date | string | null;
  priority?: string | null;
};

export type HospitalFlowInput = {
  now?: Date;
  dateKey: string;
  timeZone: string;
  dayStart: Date | string;
  dayEnd: Date | string;
  appointments: FlowAppointment[];
  encounters: FlowEncounter[];
  labOrders: FlowOrder[];
  imagingOrders: FlowOrder[];
  criticalLabResults?: number;
};

export type FlowInsight = {
  code: string;
  severity: ClinicalSeverity;
  title: ClinicalText;
  detail: ClinicalText;
  action: ClinicalText;
  metric?: ClinicalText;
};

export type FlowGroupLoad = {
  id: string;
  label: string;
  total: number;
  completed: number;
  waiting: number;
  inProgress: number;
  noShow: number;
};

export type HospitalFlowSnapshot = {
  version: string;
  generatedAt: string;
  dateKey: string;
  totals: {
    appointments: number;
    due: number;
    completed: number;
    cancelled: number;
    noShow: number;
    checkedIn: number;
    inProgress: number;
    waiting: number;
    rescheduled: number;
    other: number;
  };
  backlog: {
    count: number;
    averageOverdueMinutes: number;
    longestOverdueMinutes: number;
    patients: Array<{ id: string; doctorName: string; branchName: string; overdueMinutes: number }>;
  };
  rates: {
    noShowRate: number | null;
    cancellationRate: number | null;
    completionRate: number | null;
  };
  hourlyLoad: Array<{ hour: number; label: string; total: number; completed: number }>;
  doctorLoad: FlowGroupLoad[];
  branchLoad: FlowGroupLoad[];
  documentation: {
    signedToday: number;
    unsigned: number;
    oldestUnsignedMinutes: number | null;
    medianSigningDelayMinutes: number | null;
  };
  labs: {
    orderedToday: number;
    pending: number;
    completedToday: number;
    delayedPending: number;
    medianTurnaroundMinutes: number | null;
    p90TurnaroundMinutes: number | null;
    criticalResults: number;
  };
  imaging: {
    orderedToday: number;
    pending: number;
    completedToday: number;
    delayedPending: number;
    medianTurnaroundMinutes: number | null;
  };
  insights: FlowInsight[];
  definitions: ClinicalText[];
  limitations: ClinicalText[];
};

const VERSION = '1.0.0';

function toDate(value: Date | string | null | undefined) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function minutesBetween(start: Date, end: Date) {
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 60_000));
}

function median(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

function percentile(values: number[], p: number) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[index];
}

function percentage(part: number, whole: number) {
  if (!whole) return null;
  return Math.round((part / whole) * 1000) / 10;
}

function localHour(value: Date, timeZone: string) {
  const formatted = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: '2-digit',
    hourCycle: 'h23',
    numberingSystem: 'latn',
  }).format(value);
  const hour = Number(formatted);
  return Number.isFinite(hour) ? hour % 24 : 0;
}

function groupLoad(appointments: FlowAppointment[], key: 'doctor' | 'branch') {
  const groups = new Map<string, FlowGroupLoad & { statuses: string[] }>();
  for (const appointment of appointments) {
    const id = key === 'doctor' ? appointment.doctorProfileId : appointment.branchId;
    const label =
      (key === 'doctor' ? appointment.doctorName : appointment.branchName)?.trim() || id;
    const existing = groups.get(id) ?? {
      id,
      label,
      total: 0,
      completed: 0,
      waiting: 0,
      inProgress: 0,
      noShow: 0,
      statuses: [],
    };
    existing.total += 1;
    existing.statuses.push(appointment.status);
    groups.set(id, existing);
  }

  return [...groups.values()]
    .map((group) => ({
      id: group.id,
      label: group.label,
      total: group.total,
      completed: group.statuses.filter((status) => status === 'COMPLETED').length,
      waiting: group.statuses.filter((status) => ['PENDING', 'CONFIRMED', 'CHECKED_IN'].includes(status)).length,
      inProgress: group.statuses.filter((status) => status === 'IN_PROGRESS').length,
      noShow: group.statuses.filter((status) => status === 'NO_SHOW').length,
    }))
    .sort((a, b) => b.total - a.total);
}

export function buildHospitalFlow(input: HospitalFlowInput): HospitalFlowSnapshot {
  const now = input.now ?? new Date();
  const dayStart = toDate(input.dayStart) ?? new Date(now);
  const dayEnd = toDate(input.dayEnd) ?? new Date(now);
  const appointments = input.appointments.filter((item) => {
    const start = toDate(item.startAt);
    return start && start >= dayStart && start < dayEnd;
  });

  const statusCount = (statuses: string[]) =>
    appointments.filter((appointment) => statuses.includes(appointment.status)).length;

  const completed = statusCount(['COMPLETED']);
  const cancelled = statusCount(['CANCELLED']);
  const noShow = statusCount(['NO_SHOW']);
  const checkedIn = statusCount(['CHECKED_IN']);
  const inProgress = statusCount(['IN_PROGRESS']);
  const waiting = statusCount(['PENDING', 'CONFIRMED']);
  const rescheduled = statusCount(['RESCHEDULED']);
  const known = completed + cancelled + noShow + checkedIn + inProgress + waiting + rescheduled;
  const other = Math.max(0, appointments.length - known);
  const dueAppointments = appointments.filter((appointment) => {
    const start = toDate(appointment.startAt);
    return start && start <= now && !['CANCELLED', 'RESCHEDULED'].includes(appointment.status);
  });

  const activeWaiting = appointments
    .filter((appointment) => {
      const start = toDate(appointment.startAt);
      return (
        start &&
        start <= now &&
        ['PENDING', 'CONFIRMED', 'CHECKED_IN'].includes(appointment.status)
      );
    })
    .map((appointment) => {
      const start = toDate(appointment.startAt) as Date;
      return {
        id: appointment.id,
        doctorName: appointment.doctorName?.trim() || appointment.doctorProfileId,
        branchName: appointment.branchName?.trim() || appointment.branchId,
        overdueMinutes: minutesBetween(start, now),
      };
    })
    .sort((a, b) => b.overdueMinutes - a.overdueMinutes);

  const overdueMinutes = activeWaiting.map((item) => item.overdueMinutes);

  const hourly = new Map<number, { total: number; completed: number }>();
  for (const appointment of appointments) {
    const start = toDate(appointment.startAt);
    if (!start) continue;
    const hour = localHour(start, input.timeZone);
    const current = hourly.get(hour) ?? { total: 0, completed: 0 };
    current.total += 1;
    if (appointment.status === 'COMPLETED') current.completed += 1;
    hourly.set(hour, current);
  }
  const hourlyLoad = [...hourly.entries()]
    .map(([hour, value]) => ({
      hour,
      label: `${String(hour).padStart(2, '0')}:00`,
      total: value.total,
      completed: value.completed,
    }))
    .sort((a, b) => a.hour - b.hour);

  const signedToday = input.encounters.filter((encounter) => {
    const signedAt = toDate(encounter.signedAt);
    return encounter.status === 'SIGNED' && signedAt && signedAt >= dayStart && signedAt < dayEnd;
  });
  const signingDelays = signedToday
    .map((encounter) => {
      const created = toDate(encounter.createdAt);
      const signed = toDate(encounter.signedAt);
      if (!created || !signed) return null;
      return minutesBetween(created, signed);
    })
    .filter((value): value is number => value !== null);
  const unsigned = input.encounters.filter((encounter) => encounter.status !== 'SIGNED');
  const oldestUnsigned = unsigned
    .map((encounter) => toDate(encounter.createdAt))
    .filter((value): value is Date => Boolean(value))
    .sort((a, b) => a.getTime() - b.getTime())[0];

  const labCompleted = input.labOrders.filter((order) => {
    const resultedAt = toDate(order.resultedAt);
    return order.status === 'COMPLETED' && resultedAt && resultedAt >= dayStart && resultedAt < dayEnd;
  });
  const labTurnaround = labCompleted
    .map((order) => {
      const orderedAt = toDate(order.orderedAt);
      const resultedAt = toDate(order.resultedAt);
      return orderedAt && resultedAt ? minutesBetween(orderedAt, resultedAt) : null;
    })
    .filter((value): value is number => value !== null);
  const labPending = input.labOrders.filter((order) =>
    ['ORDERED', 'COLLECTED', 'IN_PROGRESS'].includes(order.status),
  );
  const delayedLabs = labPending.filter((order) => {
    const orderedAt = toDate(order.orderedAt);
    return orderedAt ? now.getTime() - orderedAt.getTime() > 24 * 60 * 60_000 : false;
  });

  const imagingCompleted = input.imagingOrders.filter((order) => {
    const resultedAt = toDate(order.resultedAt);
    return order.status === 'COMPLETED' && resultedAt && resultedAt >= dayStart && resultedAt < dayEnd;
  });
  const imagingTurnaround = imagingCompleted
    .map((order) => {
      const orderedAt = toDate(order.orderedAt);
      const resultedAt = toDate(order.resultedAt);
      return orderedAt && resultedAt ? minutesBetween(orderedAt, resultedAt) : null;
    })
    .filter((value): value is number => value !== null);
  const imagingPending = input.imagingOrders.filter((order) =>
    ['ORDERED', 'SCHEDULED', 'IN_PROGRESS'].includes(order.status),
  );
  const delayedImaging = imagingPending.filter((order) => {
    const orderedAt = toDate(order.orderedAt);
    return orderedAt ? now.getTime() - orderedAt.getTime() > 48 * 60 * 60_000 : false;
  });

  const insights: FlowInsight[] = [];
  const longestOverdue = overdueMinutes[0] ?? 0;
  const averageOverdue = overdueMinutes.length
    ? Math.round(overdueMinutes.reduce((sum, value) => sum + value, 0) / overdueMinutes.length)
    : 0;

  if (activeWaiting.length) {
    insights.push({
      code: 'FLOW_BACKLOG',
      severity: longestOverdue >= 45 || activeWaiting.length >= 8 ? 'high' : 'moderate',
      title: { ar: 'مرضى بانتظار بدء الزيارة', en: 'Patients waiting past their slot' },
      detail: {
        ar: `${activeWaiting.length} مريضًا تجاوزوا وقت الموعد، وأطول انتظار ${longestOverdue} دقيقة (المتوسط ${averageOverdue} دقيقة).`,
        en: `${activeWaiting.length} patients are past their appointment time; the longest delay is ${longestOverdue} minutes (average ${averageOverdue}).`,
      },
      action: {
        ar: 'راجع توزيع الأطباء والغرف الآن، وأبلغ الاستقبال بتحديث ترتيب الانتظار.',
        en: 'Review doctor and room allocation now, and ask reception to update the waiting order.',
      },
      metric: { ar: `${activeWaiting.length} منتظر`, en: `${activeWaiting.length} waiting` },
    });
  }

  const noShowRate = percentage(noShow, dueAppointments.length);
  if (dueAppointments.length >= 5 && noShowRate !== null && noShowRate >= 20) {
    insights.push({
      code: 'FLOW_NO_SHOW',
      severity: noShowRate >= 30 ? 'high' : 'moderate',
      title: { ar: 'ارتفاع نسبة عدم الحضور', en: 'High no-show rate' },
      detail: {
        ar: `${noShow} من ${dueAppointments.length} موعدًا مستحقًا لم يحضروا اليوم (${noShowRate}%).`,
        en: `${noShow} of ${dueAppointments.length} due appointments did not arrive today (${noShowRate}%).`,
      },
      action: {
        ar: 'فعّل تذكير المواعيد وتواصل هاتفيًا مع المواعيد المتأخرة، وراجع سياسة التأكيد.',
        en: 'Enable appointment reminders, call overdue bookings, and review the confirmation policy.',
      },
      metric: { ar: `${noShowRate}%`, en: `${noShowRate}%` },
    });
  }

  const medianLab = median(labTurnaround);
  if (labCompleted.length >= 3 && medianLab !== null && medianLab >= 240) {
    insights.push({
      code: 'FLOW_LAB_TURNAROUND',
      severity: medianLab >= 480 ? 'high' : 'moderate',
      title: { ar: 'زمن إنجاز المختبر طويل', en: 'Long laboratory turnaround' },
      detail: {
        ar: `الوسيط ${medianLab} دقيقة لآخر ${labCompleted.length} نتيجة مكتملة اليوم.`,
        en: `Median turnaround is ${medianLab} minutes across ${labCompleted.length} completed results today.`,
      },
      action: {
        ar: 'راجع خطوات الاستلام والتحليل والاعتماد، وحدد أولوية للعينات الحرجة.',
        en: 'Review collection, processing, and validation steps, and prioritise critical specimens.',
      },
      metric: { ar: `${medianLab} دقيقة`, en: `${medianLab} min` },
    });
  } else if (delayedLabs.length >= 3) {
    insights.push({
      code: 'FLOW_LAB_DELAY',
      severity: 'moderate',
      title: { ar: 'طلبات مختبر متأخرة', en: 'Overdue laboratory orders' },
      detail: {
        ar: `${delayedLabs.length} طلبًا مضى عليه أكثر من 24 ساعة دون نتيجة مكتملة.`,
        en: `${delayedLabs.length} orders have been pending for more than 24 hours.`,
      },
      action: {
        ar: 'راجع قائمة الطلبات العالقة مع المختبر وحدد سبب التأخير.',
        en: 'Review the stuck-order list with the laboratory and identify the cause.',
      },
      metric: { ar: `${delayedLabs.length} طلب`, en: `${delayedLabs.length} orders` },
    });
  }

  if (unsigned.length >= 5 || (oldestUnsigned && now.getTime() - oldestUnsigned.getTime() > 24 * 60 * 60_000)) {
    const oldestMinutes = oldestUnsigned ? minutesBetween(oldestUnsigned, now) : null;
    insights.push({
      code: 'FLOW_UNSIGNED_DOCUMENTATION',
      severity: unsigned.length >= 10 ? 'high' : 'moderate',
      title: { ar: 'زيارات بانتظار التوقيع', en: 'Unsigned encounters' },
      detail: {
        ar: `${unsigned.length} زيارة غير موقعة${oldestMinutes ? `، أقدمها منذ ${Math.round(oldestMinutes / 60)} ساعة` : ''}.`,
        en: `${unsigned.length} encounters are unsigned${oldestMinutes ? `; the oldest is ${Math.round(oldestMinutes / 60)} hours old` : ''}.`,
      },
      action: {
        ar: 'ذكّر الأطباء بإكمال التوثيق والتوقيع؛ لا تعتمد الزيارة قبل توقيع الطبيب.',
        en: 'Remind doctors to complete and sign documentation; an encounter is not final until the doctor signs.',
      },
      metric: { ar: `${unsigned.length} زيارة`, en: `${unsigned.length} encounters` },
    });
  }

  if (hourlyLoad.length) {
    const peak = [...hourlyLoad].sort((a, b) => b.total - a.total)[0];
    const average = appointments.length / hourlyLoad.length;
    if (peak.total >= 4 && peak.total >= average * 1.8) {
      insights.push({
        code: 'FLOW_PEAK_HOUR',
        severity: 'low',
        title: { ar: 'ذروة مواعيد في ساعة واحدة', en: 'Single-hour appointment peak' },
        detail: {
          ar: `${peak.total} موعدًا في الساعة ${peak.label} مقابل متوسط ${Math.round(average * 10) / 10} لكل ساعة عمل.`,
          en: `${peak.total} appointments at ${peak.label} versus an average of ${Math.round(average * 10) / 10} per active hour.`,
        },
        action: {
          ar: 'وازن الحجز بين الساعات أو عزّز الفريق في وقت الذروة.',
          en: 'Rebalance booking across hours or add capacity during the peak.',
        },
        metric: { ar: peak.label, en: peak.label },
      });
    }
  }

  if (!appointments.length) {
    insights.push({
      code: 'FLOW_NO_DATA',
      severity: 'info',
      title: { ar: 'لا مواعيد مسجلة اليوم', en: 'No appointments recorded today' },
      detail: {
        ar: 'لا توجد بيانات كافية لحساب تدفق المرضى لهذا اليوم.',
        en: 'There is not enough data to calculate patient flow for today.',
      },
      action: {
        ar: 'تحقق من الجدول أو اختر مؤسسة أخرى.',
        en: 'Check the schedule or select another organization.',
      },
    });
  }

  return {
    version: VERSION,
    generatedAt: now.toISOString(),
    dateKey: input.dateKey,
    totals: {
      appointments: appointments.length,
      due: dueAppointments.length,
      completed,
      cancelled,
      noShow,
      checkedIn,
      inProgress,
      waiting,
      rescheduled,
      other,
    },
    backlog: {
      count: activeWaiting.length,
      averageOverdueMinutes: averageOverdue,
      longestOverdueMinutes: longestOverdue,
      patients: activeWaiting.slice(0, 8),
    },
    rates: {
      noShowRate,
      cancellationRate: percentage(cancelled, appointments.length),
      completionRate: percentage(completed, dueAppointments.length),
    },
    hourlyLoad,
    doctorLoad: groupLoad(appointments, 'doctor'),
    branchLoad: groupLoad(appointments, 'branch'),
    documentation: {
      signedToday: signedToday.length,
      unsigned: unsigned.length,
      oldestUnsignedMinutes: oldestUnsigned ? minutesBetween(oldestUnsigned, now) : null,
      medianSigningDelayMinutes: median(signingDelays),
    },
    labs: {
      orderedToday: input.labOrders.filter((order) => {
        const orderedAt = toDate(order.orderedAt);
        return orderedAt && orderedAt >= dayStart && orderedAt < dayEnd;
      }).length,
      pending: labPending.length,
      completedToday: labCompleted.length,
      delayedPending: delayedLabs.length,
      medianTurnaroundMinutes: medianLab,
      p90TurnaroundMinutes: percentile(labTurnaround, 90),
      criticalResults: input.criticalLabResults ?? 0,
    },
    imaging: {
      orderedToday: input.imagingOrders.filter((order) => {
        const orderedAt = toDate(order.orderedAt);
        return orderedAt && orderedAt >= dayStart && orderedAt < dayEnd;
      }).length,
      pending: imagingPending.length,
      completedToday: imagingCompleted.length,
      delayedPending: delayedImaging.length,
      medianTurnaroundMinutes: median(imagingTurnaround),
    },
    insights,
    definitions: [
      {
        ar: 'المتأخرون: مواعيد اليوم التي بدأ وقتها ولم تُكتمل ولم تُلغَ، ضمن حالات الانتظار أو تسجيل الحضور.',
        en: 'Overdue: today’s appointments whose start time has passed and are still pending, confirmed, or checked in.',
      },
      {
        ar: 'نسبة عدم الحضور = حالات عدم الحضور ÷ المواعيد المستحقة (بدون الملغاة).',
        en: 'No-show rate = no-shows ÷ due appointments (cancelled appointments excluded).',
      },
      {
        ar: 'زمن إنجاز المختبر = وقت النتيجة − وقت الطلب، للنتائج المكتملة اليوم فقط.',
        en: 'Laboratory turnaround = result time − order time, for results completed today only.',
      },
      {
        ar: 'التوثيق غير المكتمل = زيارات لم يوقّعها الطبيب بعد، ضمن المؤسسة.',
        en: 'Unsigned documentation = encounters the doctor has not signed yet, within the organization.',
      },
    ],
    limitations: [
      {
        ar: 'لا تشمل هذه النسخة أسرّة التنويم أو فرز الطوارئ أو غرف العمليات؛ تحتاج تلك المؤشرات إلى ربط وحدة الأسرّة والطوارئ.',
        en: 'This version does not include inpatient beds, emergency triage, or operating rooms; those need a connected bed/ED module.',
      },
      {
        ar: 'لا تقيس هذه المؤشرات جودة الرعاية أو التشخيص، بل تدفق العمليات والتوثيق فقط.',
        en: 'These metrics measure operational flow and documentation, not care quality or diagnosis.',
      },
      {
        ar: 'البيانات ناقصة إذا لم يسجّل الاستقبال الحضور أو لم يُحدّث المختبر حالة الطلب.',
        en: 'Data is incomplete when reception does not check patients in or the laboratory does not update order status.',
      },
    ],
  };
}
