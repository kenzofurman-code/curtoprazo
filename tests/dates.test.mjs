import assert from 'node:assert/strict';
import test from 'node:test';
import { parseExcelDate, formatDateBR, formatTimestamp, toLocalDateString } from '../src/dates.ts';
import { calculatePpcDetail, ppcPeriodWeeks } from '../src/ppcDetail.ts';

for (const timezone of ['America/Sao_Paulo', 'UTC', 'Asia/Tokyo']) {
  test(`preserva datas do Excel, ISO e brasileiras em ${timezone}`, () => {
    const previous = process.env.TZ;
    process.env.TZ = timezone;
    try {
      assert.equal(parseExcelDate(45413), '2024-05-01');
      assert.equal(parseExcelDate(45413.75), '2024-05-01');
      assert.equal(parseExcelDate(45351), '2024-02-29');
      assert.equal(parseExcelDate('2026-11-03'), '2026-11-03');
      assert.equal(parseExcelDate('03/11/26'), '2026-11-03');
      assert.equal(parseExcelDate('03/11/2026'), '2026-11-03');
      assert.equal(parseExcelDate(new Date(2026, 10, 3)), '2026-11-03');
      assert.equal(toLocalDateString('2026-11-03'), '2026-11-03');
      assert.equal(formatDateBR('2026-11-03'), '03/11/26');
      assert.equal(formatDateBR('2024-02-29'), '29/02/24');
      assert.equal(formatDateBR(new Date(2026, 10, 3)), '03/11/26');
      const date = new Date(2026, 10, 3, 10, 5, 9);
      assert.equal(formatTimestamp(date), '03/11/26 10:05:09');
      assert.equal(formatTimestamp({ toDate: () => date }), '03/11/26 10:05:09');
      assert.equal(formatTimestamp({ seconds: date.getTime() / 1000 }), '03/11/26 10:05:09');
      const detail = calculatePpcDetail([], ['2026-11-02'], []);
      assert.equal(detail.rows[0].weekId, '2026-11-02');
      assert.equal(detail.rows[0].startDateStr, '02/11/26');
      assert.equal(detail.rows[0].endDateStr, '08/11/26');
    } finally {
      if (previous === undefined) delete process.env.TZ;
      else process.env.TZ = previous;
    }
  });
}

test('datas vazias ou inválidas não viram outra data válida', () => {
  for (const value of [undefined, null, '', 'inválida', '31/02/26', '2026-02-31', new Date(NaN), NaN]) {
    assert.equal(parseExcelDate(value, '2026-11-03'), '2026-11-03');
    assert.equal(formatDateBR(value), '');
  }
});

test('o detalhamento PPC inclui a semana atual assim que ela é finalizada', () => {
  const now = new Date(2026, 11, 4, 14);
  const existing = ['2026-11-02', '2026-11-23', '2026-11-30', '2026-12-07'];

  assert.deepEqual(ppcPeriodWeeks('four-weeks', now, existing), [
    '2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23'
  ]);
  assert.deepEqual(ppcPeriodWeeks('four-weeks', now, existing, true), [
    '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30'
  ]);
  assert.deepEqual(ppcPeriodWeeks('last-week', now, existing), ['2026-11-23']);
  assert.deepEqual(ppcPeriodWeeks('last-week', now, existing, true), ['2026-11-30']);
  assert.deepEqual(ppcPeriodWeeks('history', now, existing), ['2026-11-02', '2026-11-23']);
  assert.deepEqual(ppcPeriodWeeks('history', now, existing, true), ['2026-11-02', '2026-11-23', '2026-11-30']);
});

test('timestamps preservam a conversão de horário local', () => {
  const previous = process.env.TZ;
  process.env.TZ = 'America/Sao_Paulo';
  try {
    assert.equal(formatTimestamp('2026-11-03T02:00:00Z'), '02/11/26 23:00:00');
    assert.equal(formatDateBR('2026-11-03'), '03/11/26');
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});
