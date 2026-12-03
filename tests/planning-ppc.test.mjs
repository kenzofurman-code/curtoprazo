import assert from 'node:assert/strict';
import test from 'node:test';
import { getPpcUnits, summarizePpc } from '../src/planningPpc.ts';
import { calculatePpcByTeam, calculatePpcDetail } from '../src/ppcDetail.ts';

const weekId = '2026-11-30';
const packageByService = new Map(['chapisco', 'emboço', 'bandejão'].map(id => [id, { id: 'fachada' }]));
const service = (itemId, fields = {}) => ({ id: itemId, itemId, weekId, plannedThisWeek: 100, progressThisWeek: 0, ...fields });

test('PPC conta a mãe enquanto o apontamento for do pacote e detalha somente as filhas planejadas', () => {
  const plan = [service('chapisco'), service('emboço'), service('bandejão', { plannedThisWeek: 0 })];
  assert.deepEqual(summarizePpc(getPpcUnits(plan, packageByService)), { totalPlannedCount: 1, completedCount: 0, percent: 0 });

  const withPackageProgress = plan.map(task => ({ ...task, progressThisWeek: 100, progressEntrySource: 'package' }));
  assert.deepEqual(summarizePpc(getPpcUnits(withPackageProgress, packageByService)), { totalPlannedCount: 1, completedCount: 1, percent: 100 });

  withPackageProgress[1] = { ...withPackageProgress[1], progressThisWeek: 50, progressEntrySource: 'service' };
  assert.deepEqual(summarizePpc(getPpcUnits(withPackageProgress, packageByService)), { totalPlannedCount: 2, completedCount: 1, percent: 50 });
});

test('detalhamento e gestão à vista usam a unidade do pacote com os serviços da equipe selecionada', () => {
  const tasks = [
    service('chapisco', { responsible: 'Equipe A', plannedThisWeek: 50, progressThisWeek: 50, progressEntrySource: 'package' }),
    service('emboço', { responsible: 'Equipe B', progressThisWeek: 50, progressEntrySource: 'package' })
  ];
  const [all] = calculatePpcDetail(tasks, [weekId], ['Equipe A', 'Equipe B'], '', packageByService).rows;
  assert.deepEqual([all.plannedCount, all.completedCount, all.ppc], [1, 0, 0]);
  const board = calculatePpcByTeam(tasks, [weekId], ['Equipe A', 'Equipe B'], packageByService);
  assert.deepEqual(board.map(({ weeks: [week] }) => [week.plannedCount, week.completedCount, week.ppc]), [[1, 1, 100], [1, 0, 0]]);
});

test('semanas encerradas pelo cálculo anterior mantêm as atividades individuais', () => {
  const tasks = [service('chapisco', { finalized: true, progressThisWeek: 100 }), service('emboço', { finalized: true })];
  assert.deepEqual(summarizePpc(getPpcUnits(tasks, packageByService)), { totalPlannedCount: 2, completedCount: 1, percent: 50 });
});
