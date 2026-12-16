import test from 'node:test';
import assert from 'node:assert/strict';
import {summarize} from './check.mjs';

test('distinguishes startup, step and inconclusive failures', () => {
  const jobs = [
    {runner_id:0, steps:[]},
    {runner_id:7, steps:[{conclusion:'failure'}]},
    {runner_id:7, steps:[]}, {steps:[]}, {runner_id:0}
  ].map(job => ({...job, conclusion:'failure'}));
  assert.deepEqual(summarize({jobs}), {beforeRunner:1, failedStep:1, unknownFailure:3, success:0, skipped:0, cancelled:0, other:0});
});
test('skipped, cancelled and unfinished jobs do not count as failures', () => {
  const jobs = ['success','skipped','cancelled',null].map(conclusion => ({conclusion,runner_id:0,steps:[]}));
  assert.deepEqual(summarize({jobs}), {beforeRunner:0, failedStep:0, unknownFailure:0, success:1, skipped:1, cancelled:1, other:1});
});
test('rejects missing jobs', () => assert.throws(() => summarize({}), TypeError));
