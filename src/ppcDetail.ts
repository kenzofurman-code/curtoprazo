import { formatDateBR } from './dates.ts';
import { getPpcUnits, summarizePpc } from './planningPpc.ts';
import type { PpcPackageIndex, PpcTask } from './planningPpc.ts';

export type PpcPeriod = 'last-week' | 'four-weeks' | 'history';

export function getPpcSignal(ppc: number, plannedCount?: number) {
  if (plannedCount === 0) return null;
  return ppc < 40
    ? { image: 'triste', label: 'Triste: PPC abaixo de 40%' }
    : ppc <= 80
      ? { image: 'normal', label: 'Normal: PPC de 40% a 80%' }
      : { image: 'feliz', label: 'Feliz: PPC acima de 80%' };
}

function unitsByWeek(planning: PpcTask[], weeks: string[], packageByService?: PpcPackageIndex) {
  const tasks = new Map(weeks.map(weekId => [weekId, [] as PpcTask[]]));
  for (const task of planning) tasks.get(task.weekId)?.push(task);
  return new Map([...tasks].map(([weekId, weekTasks]) => [weekId, getPpcUnits(weekTasks, packageByService)]));
}

function createPpcRows(weekUnits: ReturnType<typeof unitsByWeek>, teams: string[]) {
  const selectedTeams = new Set(teams);
  return [...weekUnits].map(([weekId, units]) => {
    const { percent, totalPlannedCount, completedCount } = summarizePpc(units, selectedTeams);
    const end = new Date(weekId + 'T00:00:00');
    end.setDate(end.getDate() + 6);
    return { weekId, startDateStr: formatDateBR(weekId), endDateStr: formatDateBR(end),
      ppc: Math.round(percent), plannedCount: totalPlannedCount, completedCount };
  });
}

export function calculatePpcByTeam(planning: PpcTask[], weeks: string[], teams: string[], packageByService?: PpcPackageIndex) {
  const weekUnits = unitsByWeek(planning, weeks, packageByService);
  return [...new Set(teams)].map(team => ({ team, weeks: createPpcRows(weekUnits, [team]) }));
}

export function teamsWithPlannedActivities(planning: any[], weeks: string[], teams: string[]) {
  const period = new Set(weeks);
  const active = new Set(planning.filter(task => period.has(task.weekId) && (task.plannedThisWeek ?? 100) > 0)
    .map(task => task.responsible));
  return teams.filter(team => active.has(team));
}
const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const shiftWeek = (date: Date, weeks: number) => { const result = new Date(date); result.setDate(result.getDate() + 7 * weeks); return result; };

export function ppcPeriodWeeks(period: PpcPeriod, now: Date, existingWeeks: string[], currentWeekFinalized = false): string[] {
  const current = new Date(now);
  current.setDate(current.getDate() - ((current.getDay() + 6) % 7));
  current.setHours(0, 0, 0, 0);
  const lastWeek = currentWeekFinalized ? current : shiftWeek(current, -1);
  if (period !== 'history') {
    const count = period === 'four-weeks' ? 4 : 1;
    return Array.from({ length: count }, (_, index) => dateKey(shiftWeek(lastWeek, index - count + 1)));
  }
  const last = dateKey(lastWeek);
  const weeks = [...new Set(existingWeeks.filter(week => /^\d{4}-\d{2}-\d{2}$/.test(week) && week <= last))].sort();
  return weeks.length ? weeks : [last];
}

export function calculatePpcDetail(planning: PpcTask[], weeks: string[], teams: string[], selectedWeek = '', packageByService?: PpcPackageIndex) {
  const matchesTeam = (task: PpcTask) => !teams.length || teams.includes(task.responsible);
  const rows = createPpcRows(unitsByWeek(planning, weeks, packageByService), teams);
  const chartRows = selectedWeek ? rows.filter(row => row.weekId === selectedWeek) : rows;
  const activeWeeks = new Set(chartRows.map(row => row.weekId));
  const counts = new Map<string, number>();
  for (const task of planning) {
    if (!activeWeeks.has(task.weekId) || !matchesTeam(task) || (task.progressThisWeek ?? 0) >= (task.plannedThisWeek ?? 100)) continue;
    const reason = task.delayReason?.trim() || 'Sem motivo definido';
    counts.set(reason, (counts.get(reason) || 0) + 1);
  }
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
  const reasons = [...counts].map(([reason, count]) => ({ reason, count, percent: Math.round(count / total * 100) })).sort((a, b) => b.count - a.count);
  const causes = reasons.length <= 7 ? reasons : [...reasons.slice(0, 6), {
    reason: 'Outros motivos', count: reasons.slice(6).reduce((sum, item) => sum + item.count, 0),
    percent: Math.round(reasons.slice(6).reduce((sum, item) => sum + item.count, 0) / total * 100)
  }];
  return { rows, chartRows, causes, average: rows.length ? Math.round(rows.reduce((sum, row) => sum + row.ppc, 0) / rows.length) : 0 };
}
