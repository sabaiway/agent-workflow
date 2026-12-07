export const EXIT_SUCCESS = 0;
export const EXIT_FAILURE = 1;
export const EXIT_USAGE = 2;
export const REFUSAL = 'refusing to sync';

export const fail = (exitCode, message) => Object.assign(new Error(message), { exitCode });
