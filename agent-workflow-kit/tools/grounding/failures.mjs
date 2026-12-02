export const STOP = 1;
export const USAGE_ERROR = 2;
export const ABSENT_CODE = 'ENOENT';
export const COLLISION_CODE = 'EEXIST';
export const NOT_DIRECTORY_CODE = 'ENOTDIR';
export const ABSENT_READING = 'absent';
export const FOREIGN_READING = 'foreign';
export const OK_READING = 'ok';

export const describeFailureCode = (failure) => failure.code ?? failure.message;
export const describeCloseFailure = (reading) => reading.closeFailure === undefined ? '' : `; descriptor close failed (${reading.closeFailure})`;
export const describeUnreadable = ({ subject, cause, closeText = '' }) => `${subject} is unreadable (${cause})${closeText} — STOP`;
export const describeUnreadableReading = (subject, reading) => describeUnreadable({
  subject,
  cause: reading.outcome === ABSENT_READING ? ABSENT_CODE : reading.code,
  closeText: describeCloseFailure(reading),
});
