import {validate} from "./engine.mjs";

// Storage is browser-local, not trusted data. A malformed old record should
// never stop the estimator from starting or hide otherwise valid scenarios.
export const MAX_HISTORY = 20;

export function normalizeScenario(raw) {
  if(!raw||typeof raw!=="object"||Array.isArray(raw)) return null;
  const {name,type,date,inputs}=raw;
  if(typeof name!=="string"||!name.trim()||!["20","30"].includes(type)||typeof date!=="string") return null;
  const time=Date.parse(date);
  if(!Number.isFinite(time)) return null;
  const {values,errors}=validate(inputs);
  if(errors.length) return null;
  return {name:name.trim().slice(0,80),type,date:new Date(time).toISOString(),inputs:values};
}

export function parseHistory(text) {
  if(typeof text!=="string") return [];
  try {
    const parsed=JSON.parse(text);
    if(!Array.isArray(parsed)) return [];
    return parsed.map(normalizeScenario).filter(Boolean).slice(0,MAX_HISTORY);
  } catch {
    return [];
  }
}

// Re-read storage immediately before saving, instead of writing a stale
// in-memory list when another tab has saved a scenario in the meantime.
export function prependScenario(record, storedText) {
  const scenario = normalizeScenario(record);
  if (!scenario) throw new TypeError("Invalid saved scenario.");
  return [scenario, ...parseHistory(storedText)].slice(0, MAX_HISTORY);
}
