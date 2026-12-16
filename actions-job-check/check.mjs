import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export function summarize({jobs}) {
  if (!Array.isArray(jobs)) throw new TypeError('Expected jobs array');
  const counts = {beforeRunner: 0, failedStep: 0, unknownFailure: 0, success: 0, skipped: 0, cancelled: 0, other: 0};
  for (const job of jobs) {
    const {conclusion, runner_id, steps} = job;
    if (conclusion === 'failure') {
      if (Array.isArray(steps) && steps.some(s => s.conclusion === 'failure')) counts.failedStep++;
      else if (runner_id === 0 && Array.isArray(steps) && !steps.length) counts.beforeRunner++;
      else counts.unknownFailure++;
    } else if (['success', 'skipped', 'cancelled'].includes(conclusion)) counts[conclusion]++;
    else counts.other++;
  }
  return counts;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(JSON.stringify(summarize(JSON.parse(readFileSync(0, 'utf8')))));
  } catch {
    console.error('Invalid job list');
    process.exitCode = 1;
  }
}
