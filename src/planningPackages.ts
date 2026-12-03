export type PlanningPackage = { id: string; name: string; floor: string; macro: string };

type ScheduleItem = { id: string; service: string; macro: string; floor: string };

export function indexPlanningPackages<T extends ScheduleItem>(
  schedule: T[], familyKey: (item: T) => string, isParent: (item: T) => boolean
) {
  const parents = new Map<string, PlanningPackage>();
  for (const item of schedule) {
    if (item && isParent(item)) {
      parents.set(familyKey(item), { id: item.id, name: item.service || item.macro, floor: item.floor, macro: item.macro });
    }
  }
  const byServiceId = new Map<string, PlanningPackage>();
  for (const item of schedule) {
    if (!item || isParent(item)) continue;
    const parent = parents.get(familyKey(item));
    if (parent) byServiceId.set(item.id, parent);
  }
  return byServiceId;
}

export type PlanningGroup<T> = { kind: 'service'; item: T } | { kind: 'package'; parent: PlanningPackage; items: T[] };

export function groupPlanningItems<T>(items: T[], getPackage: (item: T) => PlanningPackage | undefined): PlanningGroup<T>[] {
  const result: PlanningGroup<T>[] = [];
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const parent = getPackage(item);
    if (!parent) {
      result.push({ kind: 'service', item });
      continue;
    }
    let services = groups.get(parent.id);
    if (!services) {
      services = [];
      groups.set(parent.id, services);
      result.push({ kind: 'package', parent, items: services });
    }
    services.push(item);
  }
  return result;
}

type WeeklyService = {
  id: string;
  plannedThisWeek?: number;
  progressThisWeek?: number;
  isCarryOver?: boolean;
  carryOverPlannedTarget?: number;
};

export type ProgressEntrySource = 'package' | 'service';

export function hasIndividualProgress(services: ReadonlyArray<{ progressThisWeek?: number; progressEntrySource?: ProgressEntrySource }>) {
  return services.some(service => service.progressEntrySource === 'service' ||
    (service.progressEntrySource !== 'package' && Number(service.progressThisWeek ?? 0) > 0));
}

export function getWeeklyPackagePercents<T extends WeeklyService & { executedBefore?: number; executedBeforeRaw?: number }>(
  services: readonly T[], costFor: (service: T) => number
) {
  return {
    target: summarizeServicePercent(services, service => service.plannedThisWeek ?? 100, costFor),
    actual: summarizeServicePercent(services, service => service.progressThisWeek ?? 0, costFor),
    previous: summarizeServicePercent(services, service => service.executedBeforeRaw ?? service.executedBefore ?? 0, costFor)
  };
}

export function unionWorkDays(schedules: readonly number[][]) {
  return [0, 1, 2, 3, 4].map(day => Number(schedules.some(schedule => schedule[day] === 1)));
}

export function packageProgressStep(percent: number) {
  if (!Number.isFinite(percent)) return 0;
  return Math.floor(Math.max(0, Math.min(100, percent)) / 25) * 25;
}

export function summarizeServicePercent<T>(services: readonly T[], valueFor: (service: T) => number, costFor: (service: T) => number) {
  let total = 0;
  let costTotal = 0;
  let weightedTotal = 0;
  let uniform: number | null = null;
  services.forEach((service, index) => {
    const rawValue = Number(valueFor(service));
    const value = Number.isFinite(rawValue) ? Math.max(0, Math.min(100, rawValue)) : 0;
    const cost = Number(costFor(service));
    total += value;
    if (Number.isFinite(cost) && cost > 0) {
      weightedTotal += value * cost;
      costTotal += cost;
    }
    if (index === 0) uniform = value;
    else if (value !== uniform) uniform = null;
  });
  return {
    percent: uniform ?? (costTotal > 0 ? weightedTotal / costTotal : services.length ? total / services.length : 0),
    uniform
  };
}

export function summarizePackage<T extends WeeklyService>(services: readonly T[], isLocked: (service: T) => boolean) {
  let planned = 0;
  let completed = 0;
  const progressToRecord = new Map<string, number>();
  for (const service of services) {
    const goal = Number(service.plannedThisWeek ?? 100);
    if (!Number.isFinite(goal) || goal <= 0 || goal > 100) continue;
    planned++;
    if (Number(service.progressThisWeek ?? 0) >= goal) {
      completed++;
    } else if (!isLocked(service)) {
      const hasOriginalCarryOverGoal = service.isCarryOver && goal === Number(service.carryOverPlannedTarget);
      progressToRecord.set(service.id, hasOriginalCarryOverGoal ? 100 : goal);
    }
  }
  return { planned, completed, progressToRecord };
}
