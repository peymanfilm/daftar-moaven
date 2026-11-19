export interface StatisticsBreakdown {
  id: string;
  value: number | null;
  exhaustive: boolean;
  children: StatisticsBreakdown[];
}

export interface StatisticsDimension {
  id: string;
  exhaustive: boolean;
  categories: StatisticsBreakdown[];
}

export interface StatisticsValidationIssue {
  path: string;
  message: string;
}

export function validateStatistics(
  total: number | null,
  dimensions: StatisticsDimension[],
): StatisticsValidationIssue[] {
  const issues: StatisticsValidationIssue[] = [];
  const validCount = (value: number | null) => value !== null && Number.isSafeInteger(value) && value >= 0;
  if (!validCount(total)) issues.push({ path: "total", message: "مقدار کل باید عدد صحیح نامنفی باشد." });

  function validateChildren(parent: number | null, exhaustive: boolean, children: StatisticsBreakdown[], path: string) {
    const ids = new Set<string>();
    for (const [index, child] of children.entries()) {
      const childPath = `${path}.${index}`;
      if (!child.id || ids.has(child.id)) issues.push({ path: `${childPath}.id`, message: "شناسه دسته باید یکتا و غیرخالی باشد." });
      ids.add(child.id);
      if (child.value !== null && !validCount(child.value)) issues.push({ path: `${childPath}.value`, message: "مقدار باید عدد صحیح نامنفی باشد." });
      if (exhaustive && child.value === null) issues.push({ path: `${childPath}.value`, message: "مقدار دسته در تفکیک جامع الزامی است." });
      if (child.children.length > 0) {
        if (child.value === null) issues.push({ path: `${childPath}.value`, message: "برای دسته دارای زیرگروه، مقدار والد الزامی است." });
        validateChildren(child.value, child.exhaustive, child.children, `${childPath}.children`);
      }
    }
    if (parent === null || !validCount(parent)) return;
    const known = children.filter((child) => validCount(child.value)).reduce((sum, child) => sum + (child.value ?? 0), 0);
    if (known > parent || (exhaustive && children.every((child) => child.value !== null && validCount(child.value)) && known !== parent)) {
      issues.push({ path, message: exhaustive ? "مجموع دسته‌ها باید با مقدار والد برابر باشد." : "مجموع دسته‌ها نمی‌تواند از مقدار والد بیشتر باشد." });
    }
  }

  const dimensionIds = new Set<string>();
  for (const [index, dimension] of dimensions.entries()) {
    const path = `dimensions.${index}`;
    if (!dimension.id || dimensionIds.has(dimension.id)) issues.push({ path: `${path}.id`, message: "شناسه بُعد باید یکتا و غیرخالی باشد." });
    dimensionIds.add(dimension.id);
    validateChildren(total, dimension.exhaustive, dimension.categories, `${path}.categories`);
  }
  return issues;
}
