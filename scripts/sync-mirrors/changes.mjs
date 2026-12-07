export const COPY_ACTION = 'copy';
export const DELETE_ACTION = 'delete';
export const WRITE_ACTION = 'write';
export const SINGLE_TARGET = 1;

export const composeCopyChange = ({ relativePath, source, target }) => ({ action: COPY_ACTION, relativePath, source, target });

export const composeWriteChange = ({ relativePath, target, content }) => ({ action: WRITE_ACTION, relativePath, target, content });

export const summarizePlan = (changes, plannedCount) => ({ changes, identical: plannedCount - changes.length });
