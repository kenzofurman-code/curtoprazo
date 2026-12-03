import { hasIndividualProgress } from './planningPackages.ts';
import type { ProgressEntrySource } from './planningPackages.ts';

export type PpcTask = {
  id?: string;
  itemId?: string;
  weekId?: string;
  responsible?: string;
  isManual?: boolean;
  finalized?: boolean;
  ppcPackageId?: string;
  plannedThisWeek?: number;
  progressThisWeek?: number;
  progressEntrySource?: ProgressEntrySource;
  delayReason?: string;
};

export type PpcPackageIndex = ReadonlyMap<string, { id: string }>;
type PpcUnit<T = PpcTask> = { tasks: T[]; packageId?: string };

const isPlanned = (task: PpcTask) => (task.plannedThisWeek ?? 100) > 0;

export function getPpcUnits<T extends PpcTask>(tasks: readonly T[], packageByService?: PpcPackageIndex, keepFinalizedGrouping = true): PpcUnit<T>[] {
  const units: PpcUnit<T>[] = [];
  const groups = new Map<string, { packageId: string; recorded: boolean; tasks: T[] }>();

  for (const task of tasks) {
    const recorded = keepFinalizedGrouping && !!task.finalized;
    const packageId = task.isManual ? undefined : recorded ? task.ppcPackageId
      : packageByService?.get(task.itemId ?? '')?.id ?? task.ppcPackageId;
    if (!packageId) {
      if (isPlanned(task)) units.push({ tasks: [task] });
      continue;
    }

    const key = `${recorded ? 'closed' : 'open'}:${packageId}`;
    const group = groups.get(key);
    if (group) group.tasks.push(task);
    else groups.set(key, { packageId, recorded, tasks: [task] });
  }

  for (const group of groups.values()) {
    const planned = group.tasks.filter(isPlanned);
    if (!planned.length) continue;

    if (group.recorded || !hasIndividualProgress(group.tasks)) {
      units.push({ tasks: planned, packageId: group.packageId });
    } else {
      for (const task of planned) units.push({ tasks: [task] });
    }
  }
  return units;
}

export function summarizePpc(units: readonly PpcUnit[], teams?: ReadonlySet<string>) {
  let totalPlannedCount = 0;
  let completedCount = 0;
  for (const unit of units) {
    const tasks = teams?.size ? unit.tasks.filter(task => teams.has(task.responsible ?? '')) : unit.tasks;
    if (!tasks.length) continue;
    totalPlannedCount++;
    if (tasks.every(task => (task.progressThisWeek ?? 0) >= (task.plannedThisWeek ?? 100))) completedCount++;
  }
  return { totalPlannedCount, completedCount, percent: totalPlannedCount ? completedCount / totalPlannedCount * 100 : 0 };
}
