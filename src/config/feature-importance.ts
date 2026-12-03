/**
 * Constants for held-out feature importance. Computation lives in `web-ml`; these values only
 * choose how much of it the app requests and how many rows the comparison displays.
 */

/** Rows shown in the importance chart before the learner asks for every feature. */
export const TOP_N = 15;

/** Shuffles requested per column and partition. */
export const REPEATS_DEFAULT = 5;

/** Shuffles requested per column once the time budget is at risk. */
export const REPEATS_MIN = 3;

/** Base seed from which each partition derives its own shuffle seed. */
export const IMPORTANCE_SEED = 0;

/** Projected wall time for the remaining folds above which fewer shuffles are requested. */
export const IMPORTANCE_BUDGET_MS = 60_000;

/** Smallest spread of ranks between two comparable models that counts as disagreement. */
export const DISAGREEMENT_RANK_RANGE = 3;
