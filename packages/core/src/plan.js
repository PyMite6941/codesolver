// How many workers a run gets. This is the only place that decides it.
//   processing 'sequential': always one worker, one try after another.
//   processing 'parallel':   the Power setting picks the number.
export function planWorkers({ processing = 'parallel', mode = 'balanced', cores = 1 }) {
  if (processing === 'sequential') return 1;
  if (mode === 'saver') return 1;
  if (mode === 'max') return Math.max(1, cores - 1); // one core stays free for the page
  return Math.max(1, Math.floor(cores / 2));
}
