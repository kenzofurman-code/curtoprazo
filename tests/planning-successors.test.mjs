import assert from 'node:assert/strict';
import test from 'node:test';
import { indexPlanningDependencies } from '../src/planningSuccessors.ts';

const activity = (id, floor, fields = {}) => ({ id, floor, macro: 'Acabamento', service: id, ...fields });
const index = (schedule) => indexPlanningDependencies(schedule, row => `${row.floor}/${row.macro}`, row => !!row.isParent);

test('lista os dois vínculos do cronograma e espera os demais pré-requisitos', () => {
  const schedule = [
    activity('emboço-8', '8º', { originalId: '11', successors: ['12'] }),
    activity('contrapiso-8', '8º', { originalId: '12', predecessors: ['11'] }),
    activity('emboço-9', '9º', { predecessors: ['11'] }),
    activity('base-9', '9º'),
    activity('pintura-9', '9º', { predecessors: ['11', 'base-9'] }),
    activity('serviço-sem-vínculo', '8º')
  ];
  const dependencies = index(schedule);
  const completed = new Set(['emboço-8']);
  const progress = row => completed.has(row.id) ? 100 : 0;

  assert.deepEqual(dependencies.releasedBy('emboço-8', progress).map(row => row.id), ['contrapiso-8', 'emboço-9']);
  completed.add('base-9');
  assert.deepEqual(dependencies.releasedBy('base-9', progress).map(row => row.id), ['pintura-9']);
});

test('aguarda a conclusão dos serviços do pacote e inclui os serviços do pacote sucessor', () => {
  const schedule = [
    activity('pacote-8', '8º', { isParent: true, successors: ['pacote-9'] }),
    activity('serviço-a-8', '8º', { inheritedDependenciesFrom: 'pacote-8', successors: ['pacote-9'] }),
    activity('serviço-b-8', '8º', { inheritedDependenciesFrom: 'pacote-8', successors: ['pacote-9'] }),
    activity('pacote-9', '9º', { isParent: true, predecessors: ['pacote-8'] }),
    activity('serviço-a-9', '9º', { inheritedDependenciesFrom: 'pacote-9', predecessors: ['pacote-8'] }),
    activity('serviço-b-9', '9º', { predecessors: ['base-9'] }),
    activity('base-9', '9º', { macro: 'Estrutura' })
  ];
  const dependencies = index(schedule);
  const completed = new Set(['serviço-a-8']);
  const progress = row => completed.has(row.id) ? 100 : 0;

  assert.deepEqual(dependencies.releasedBy('serviço-a-8', progress), []);
  completed.add('serviço-b-8');
  assert.deepEqual(dependencies.releasedBy('serviço-b-8', progress).map(row => row.id), ['serviço-a-9']);
  completed.add('base-9');
  assert.deepEqual(dependencies.releasedBy('base-9', progress).map(row => row.id), ['serviço-b-9']);
});
