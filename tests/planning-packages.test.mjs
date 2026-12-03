import assert from 'node:assert/strict';
import test from 'node:test';
import { groupPlanningItems, hasIndividualProgress, indexPlanningPackages, packageProgressStep, summarizePackage, summarizeServicePercent, unionWorkDays } from '../src/planningPackages.ts';

test('agrupa os serviços pelo pacote do cronograma e pelo pavimento', () => {
  const packageRow = (id, floor) => ({ id, floor, macro: 'Revestimento', service: 'Revestimento', isParent: true });
  const child = (id, floor) => ({ id, floor, macro: 'Revestimento', service: id });
  const schedule = [packageRow('revest-8', '8º'), child('emboço-8', '8º'), child('contrapiso-8', '8º'),
    packageRow('revest-9', '9º'), child('emboço-9', '9º'), packageRow('revest-10', '10º')];
  const index = indexPlanningPackages(schedule, item => `${item.floor}/${item.macro}`, item => item.isParent);
  const tasks = [{ itemId: 'emboço-8' }, { itemId: 'avulso' }, { itemId: 'emboço-9' }, { itemId: 'contrapiso-8' }, { itemId: 'revest-10' }];

  const groups = groupPlanningItems(tasks, task => index.get(task.itemId));
  assert.deepEqual(groups.map(group => group.kind === 'package'
    ? [group.parent.id, group.parent.floor, group.items.map(item => item.itemId)] : group.item.itemId), [
    ['revest-8', '8º', ['emboço-8', 'contrapiso-8']], 'avulso', ['revest-9', '9º', ['emboço-9']], 'revest-10'
  ]);
});

test('o atalho registra só os serviços planejados, pendentes e editáveis', () => {
  const services = [
    { id: 'adiantado', plannedThisWeek: 50, progressThisWeek: 75 },
    { id: 'parcial', plannedThisWeek: 75, progressThisWeek: 50 },
    { id: 'fora-do-plano', plannedThisWeek: 0, progressThisWeek: 25 },
    { id: 'fechado', plannedThisWeek: 100, progressThisWeek: 25, finalized: true },
    { id: 'saldo', plannedThisWeek: 25, progressThisWeek: 0, isCarryOver: true, carryOverPlannedTarget: 25 },
    { id: 'saldo-ajustado', plannedThisWeek: 75, progressThisWeek: 0, isCarryOver: true, carryOverPlannedTarget: 50 },
    { id: 'legado' }
  ];
  const summary = summarizePackage(services, service => service.finalized);
  assert.equal(summary.planned, 6);
  assert.equal(summary.completed, 1);
  assert.deepEqual([...summary.progressToRecord], [['parcial', 75], ['saldo', 100], ['saldo-ajustado', 75], ['legado', 100]]);
});

test('percentual da mãe reflete os custos das filhas e indica valor uniforme separadamente', () => {
  const services = [{ progress: 50, cost: 70 }, { progress: 0, cost: 30 }];
  const summarize = rows => summarizeServicePercent(rows, row => row.progress, row => row.cost);

  assert.deepEqual(summarize(services), { percent: 35, uniform: null });
  assert.deepEqual(summarize(services.map(row => ({ ...row, progress: 25 }))), { percent: 25, uniform: 25 });
  assert.deepEqual(summarize(services.map(row => ({ ...row, cost: 0 }))), { percent: 25, uniform: null });
});

test('os dias da mãe são a união dos dias marcados nas filhas', () => {
  assert.deepEqual(unionWorkDays([[1, 1, 1, 0, 0], [0, 0, 1, 1, 1]]), [1, 1, 1, 1, 1]);
  assert.deepEqual(unionWorkDays([[0, 0, 1, 1, 1], [0, 0, 1, 1, 1]]), [0, 0, 1, 1, 1]);
  assert.deepEqual(unionWorkDays([[1, 0, 0, 0, 0], [0, 0, 0, 0, 1]]), [1, 0, 0, 0, 1]);
  assert.deepEqual(unionWorkDays([[0, 0, 0, 0, 0]]), [0, 0, 0, 0, 0]);
});

test('a mãe marca o degrau inteiro inferior sem arredondar o valor gravado nas filhas', () => {
  const services = [{ progress: 75, cost: 70 }, { progress: 25, cost: 30 }];
  const result = summarizeServicePercent(services, row => row.progress, row => row.cost);
  assert.equal(result.percent, 60);
  assert.equal(packageProgressStep(result.percent), 50);
  assert.deepEqual([0, 24.9, 25, 49.9, 74.9, 75, 99.9, 100].map(packageProgressStep), [0, 0, 25, 25, 50, 75, 75, 100]);
});

test('um apontamento individual a zero ou um realizado de legado detalha o pacote', () => {
  assert.equal(hasIndividualProgress([{ progressThisWeek: 0 }]), false);
  assert.equal(hasIndividualProgress([{ progressThisWeek: 100, progressEntrySource: 'package' }]), false);
  assert.equal(hasIndividualProgress([{ progressThisWeek: 0, progressEntrySource: 'service' }]), true);
  assert.equal(hasIndividualProgress([{ progressThisWeek: 50 }]), true);
});
