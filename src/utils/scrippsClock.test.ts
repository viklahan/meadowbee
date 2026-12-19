import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SCRIPPS_FINISH_SECONDS,
  SCRIPPS_REGULAR_SECONDS,
  SCRIPPS_TOTAL_SECONDS,
  getScrippsClockState,
} from './scrippsClock';

test('Scripps clock constants equal 2:00 Regular + 0:30 Finish = 2:30 Total', () => {
  assert.equal(SCRIPPS_REGULAR_SECONDS, 120);
  assert.equal(SCRIPPS_FINISH_SECONDS, 30);
  assert.equal(SCRIPPS_TOTAL_SECONDS, 150);
});

test('Regular Time counts 2:00 down to 0:01 with pronouncer clues unlocked', () => {
  const start = getScrippsClockState(150);
  assert.equal(start.phase, 'regular');
  assert.equal(start.displaySeconds, 120);
  assert.equal(start.displayFormatted, '2:00');
  assert.equal(start.cluesLocked, false);

  const lastRegular = getScrippsClockState(31);
  assert.equal(lastRegular.phase, 'regular');
  assert.equal(lastRegular.displaySeconds, 1);
  assert.equal(lastRegular.displayFormatted, '0:01');
  assert.equal(lastRegular.cluesLocked, false);
});

test('Finish Time counts 0:30 down to 0:01 with pronouncer clues locked', () => {
  const finishStart = getScrippsClockState(30);
  assert.equal(finishStart.phase, 'finish');
  assert.equal(finishStart.displaySeconds, 30);
  assert.equal(finishStart.displayFormatted, '0:30');
  assert.equal(finishStart.cluesLocked, true);

  const almostDone = getScrippsClockState(1);
  assert.equal(almostDone.phase, 'finish');
  assert.equal(almostDone.displayFormatted, '0:01');
  assert.equal(almostDone.cluesLocked, true);
});

test('Expired clock reaches 0:00 and stays locked', () => {
  const expired = getScrippsClockState(0);
  assert.equal(expired.phase, 'expired');
  assert.equal(expired.displaySeconds, 0);
  assert.equal(expired.displayFormatted, '0:00');
  assert.equal(expired.cluesLocked, true);

  const negative = getScrippsClockState(-5);
  assert.equal(negative.phase, 'expired');
  assert.equal(negative.totalRemaining, 0);
});
