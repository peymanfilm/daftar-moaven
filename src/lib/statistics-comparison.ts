export type ComparisonCategory = { id: string; name: string; value: number | null; children: ComparisonCategory[] };
export type ComparisonDimension = { id: string; name: string; categories: ComparisonCategory[] };
export type ComparisonSnapshot = { total: number; snapshot: ComparisonDimension[] };
export type ComparisonRow = { key: string; previousPath: string[] | null; currentPath: string[] | null; previous: number | null; current: number | null; difference: number | null; percent: number | null; status: "matched" | "added" | "removed" | "missing" };

export function compareStatistics(previous: ComparisonSnapshot, current: ComparisonSnapshot): ComparisonRow[] {
  type Entry = { path: string[]; value: number | null };
  const flatten = (snapshot: ComparisonSnapshot) => {
    const entries = new Map<string, Entry>();
    entries.set(JSON.stringify([]), { path: [], value: snapshot.total });
    const visit = (categories: ComparisonCategory[], ids: string[], names: string[]) => {
      for (const category of categories) {
        const nextIds = [...ids, category.id];
        const nextNames = [...names, category.name];
        entries.set(JSON.stringify(nextIds), { path: nextNames, value: category.value });
        visit(category.children, nextIds, nextNames);
      }
    };
    for (const dimension of snapshot.snapshot) visit(dimension.categories, [dimension.id], [dimension.name]);
    return entries;
  };
  const before = flatten(previous);
  const after = flatten(current);
  return [...new Set([...before.keys(), ...after.keys()])].map((key) => {
    const oldEntry = before.get(key);
    const newEntry = after.get(key);
    const oldValue = oldEntry?.value ?? null;
    const newValue = newEntry?.value ?? null;
    const status = !oldEntry ? "added" : !newEntry ? "removed" : oldValue === null || newValue === null ? "missing" : "matched";
    const difference = status === "matched" && oldValue !== null && newValue !== null ? newValue - oldValue : null;
    return { key, previousPath: oldEntry?.path ?? null, currentPath: newEntry?.path ?? null, previous: oldValue, current: newValue, difference, percent: difference !== null && oldValue !== null && oldValue !== 0 ? difference / oldValue * 100 : null, status };
  });
}
