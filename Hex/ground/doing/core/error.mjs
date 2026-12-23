// Every refusal in layer 6 is a DoingError with a code from this list; `hint` says what to do about it. Layer 1's own refusals pass through.
export const CODES = {
  'argument': 'The function was given something it does not take. This is a mistake in the calling program.',
  'kind.declare': 'A task kind needs a step function, and must say whether its steps are repeatable: true, false, or a function that decides per step.',
  'kind.unknown': 'This program has not registered that kind of task. A record only names a kind; it never carries code.',
  'record.format': 'This is not a record of a format and version this program knows. It is left as it is.',
  'record.broken': 'The record has a field that is missing or cannot be right. It is left as it is.',
  'task.unknown': 'There is no task with this ID.',
  'task.exists': 'There is already a task with this ID.',
  'task.step': 'A task cannot go from its present state to that one.',
  'task.cycle': 'These tasks would wait for each other for ever.',
  'task.question': 'A step of this task may have run already. Look, then answer: "again" to run it once more, or "ran" with what it led to.',
  'task.no-question': 'This task has no open question.',
  'step.result': 'A step returns { next: checkpoint } to go on, or { done: result } at the end; both hold values of layer 1.',
  'step.error': 'The step stopped with an error.',
  'schedule.unknown': 'There is no schedule with this ID.',
  'schedule.rule': 'A rule is { once: instant }, { every: seconds, from: instant } or { daily: "07:30", zone: "Europe/Budapest" }.',
  'schedule.past': 'That moment has already passed. Add the task directly instead.',
  'host.missing': 'The system underneath does not offer something layer 6 needs.',
  'store.failed': 'A record could not be saved, so nothing more is started. Repair the storage and open again; the tasks go on from what was saved.',
  'closed': 'This engine was closed. Open a new one.',
};

export class DoingError extends Error {
  constructor(code, detail) { super(detail); this.name = 'DoingError'; this.code = code; this.hint = CODES[code] || ''; }
}
export const fail = (code, detail) => { throw new DoingError(code, detail); };
