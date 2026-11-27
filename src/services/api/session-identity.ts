// Process-local generation, deliberately independent of stores and credentials.
let generation = 0;
export const sessionGeneration = () => generation;
export const advanceSession = () => ++generation;
export const isCurrentSession = (candidate?: number) =>
  candidate === undefined || candidate === generation;
