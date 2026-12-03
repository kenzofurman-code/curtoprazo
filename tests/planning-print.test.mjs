import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import { getWeeklyPackagePercents, groupPlanningItems, hasIndividualProgress, summarizePackage, unionWorkDays } from '../src/planningPackages.ts';

const source = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
const ast = ts.createSourceFile('App.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const declarations = new Map();
function visit(node) {
  if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
    declarations.set(node.name.text, node.getText(ast));
  }
  ts.forEachChild(node, visit);
}
visit(ast);

function printPlanning(tasks, options = {}) {
  let html;
  const context = {
    currentWeekStart: new Date('2026-11-23T12:00:00'),
    filteredWeeklyTasks: tasks, weeklyTasks: tasks, projects: [], selectedProjectId: 'platea',
    groupPlanningItems, getWeeklyPackagePercents, summarizePackage, unionWorkDays, hasIndividualProgress,
    packageByService: new Map(), packageDetails: {}, getItemCost: () => 0,
    getSimpleServiceInstruction: task => task.activityName, formatDateBR: () => '23/11/26',
    toISODate: date => date.toISOString().slice(0, 10), projectCity: '', weatherCache: {},
    getWeatherEmoji: () => '', formatTimestamp: () => 'Teste',
    window: { open: () => ({ document: { write: value => { html = value; }, close() {} } }) },
    ...options
  };
  const code = ['normalizeDailyWork', 'handlePrintPlanning']
    .map(name => `const ${declarations.get(name)};`).join('\n');
  vm.runInNewContext(ts.transpile(code, { target: ts.ScriptTarget.ES2022 }) + '\nhandlePrintPlanning();', context);
  return { html, rows: JSON.parse(html.match(/var allRows=(.*);/)[1]) };
}

function renderPrintBody(html, actions = '') {
  let body;
  const document = {
    addEventListener() {},
    querySelectorAll: () => [],
    getElementById: id => id === 'pb'
      ? { set innerHTML(value) { body = value; } }
      : { style: {}, classList: { add() {}, remove() {} } }
  };
  vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1] + '\n' + actions, { document, window: {} });
  return body;
}

test('impressão usa os mesmos dias exibidos no planejamento para dados antigos e novos', () => {
  const days = [[0, 0, 0, 0, 0], undefined, [], [1, 1, 1, 1, 1], [1, 0, 1, 0, 1], [0, 0, 0, 0, 0]];
  const tasks = days.map((dailyWork, index) => ({
    activityName: `Atividade ${index}`, dailyWork, dailyWorkExplicit: index === 5, floor: '12º Pav', responsible: 'SILFOR'
  }));
  const original = JSON.stringify(tasks);
  const { html, rows } = printPlanning(tasks);
  assert.deepEqual(rows.map(row => row.dailyWork), [
    [1, 1, 1, 1, 1], [1, 1, 1, 1, 1], [1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1], [1, 0, 1, 0, 1], [0, 0, 0, 0, 0]
  ]);
  const body = renderPrintBody(html);
  const counts = [...body.matchAll(/<div class="days-cell">([\s\S]*?)<\/td>/g)]
    .map(match => (match[1].match(/day-chip worked/g) || []).length);
  assert.deepEqual(counts, [5, 5, 5, 5, 3, 0]);
  assert.equal(JSON.stringify(tasks), original);
});

test('impressão abre o pacote somente com apontamento individual e mantém as filhas junto da mãe ao ordenar ou filtrar', () => {
  const parent = { id: 'fachada', name: 'Fachada C', floor: '8º Pav' };
  const children = [
    { id: 'row1', itemId: 'chapisco', activityName: 'Chapisco', responsible: 'Equipe A', dailyWork: [1, 1, 1, 0, 0] },
    { id: 'row2', itemId: 'emboco', activityName: 'Emboço', responsible: 'Equipe B', dailyWork: [0, 0, 1, 1, 1] }
  ];
  const extra = { activityName: 'Limpeza', isManual: true };
  const options = {
    packageByService: new Map(children.map(task => [task.itemId, parent])),
    packageDetails: { details: { fachada: { efetivo: 12, observations: 'Acesso <norte>' } } },
    getItemCost: id => id === 'chapisco' ? 70 : 30
  };
  const names = rows => rows.map(row => row.activityName);
  const planned = printPlanning([...children, extra], options);
  assert.deepEqual(names(planned.rows), ['Fachada C', 'Limpeza']);
  assert.equal(planned.rows[0].efetivo, 12);
  assert.deepEqual(planned.rows[0].dailyWork, [1, 1, 1, 1, 1]);
  assert.match(renderPrintBody(planned.html), /Acesso &lt;norte&gt;/);

  const fromPackage = children.map(task => ({ ...task, progressThisWeek: 25, progressEntrySource: 'package' }));
  const measured = printPlanning([...fromPackage, extra], options);
  assert.deepEqual(names(measured.rows), ['Fachada C', 'Limpeza']);
  assert.equal(measured.rows[0].progressThisWeek, 25);

  const individual = [{ ...fromPackage[0], progressThisWeek: 75, progressEntrySource: 'service' }, fromPackage[1], extra];
  const detailed = printPlanning(individual, options);
  assert.deepEqual(names(detailed.rows), ['Fachada C', 'Chapisco', 'Emboço', 'Limpeza']);
  assert.equal(detailed.rows[0].progressThisWeek, 60);
  const filteredAndSorted = renderPrintBody(detailed.html, "selectedTeams = ['Equipe A']; sk = 'activityName'; rt();");
  assert.match(filteredAndSorted, /Fachada C.*package-service.*Chapisco/);
  assert.doesNotMatch(filteredAndSorted, /Emboço|Limpeza/);
});
