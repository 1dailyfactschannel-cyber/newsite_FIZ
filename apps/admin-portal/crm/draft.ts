import type { Details } from "../../../packages/contracts/crm";

export function compareDetails(base: Details, local: Details, remote: Details) {
  function flatten(d: Details): Record<string, string | boolean> {
    const { values, ...plain } = d;
    return { ...plain, ...Object.fromEntries(Object.entries(values).map(([k, v]) => ["values." + k, v])) };
  }
  const b = flatten(base),
    l = flatten(local),
    r = flatten(remote);
  return [...new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(r)])]
    .filter((k) => l[k] !== b[k] && l[k] !== r[k])
    .map((key) => ({ key, local: l[key], remote: r[key], conflict: r[key] !== b[key] }));
}
export function mergeDetails(base: Details, local: Details, remote: Details, useRemote: string[]): Details {
  const merged: Details = { ...remote, values: { ...remote.values } };
  for (const entry of compareDetails(base, local, remote)) {
    if (useRemote.includes(entry.key)) continue;
    if (entry.key.startsWith("values.")) {
      const key = entry.key.slice(7);
      if (typeof entry.local === "string") merged.values[key] = entry.local;
      else delete merged.values[key];
    } else Object.assign(merged, { [entry.key]: entry.local });
  }
  return merged;
}
