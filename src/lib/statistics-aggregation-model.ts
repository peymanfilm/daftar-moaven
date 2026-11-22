// تعریف‌های مشترک مدل تجمیع — از statistics-aggregation جدا شده
// (سایر بخش‌های این ماژول از اینجا وارد می‌کنند)

/** یک مقدار مجاز ویژگی، با امکان سلسله‌مراتب */
export interface AggregationValue {
  id: string;
  label: string;
  parentId: string | null;
  position: number;
}

/** تعریف یک ویژگی و مقادیر مجازش */
export interface AggregationAttribute {
  id: string;
  name: string;
  position: number;
  values: AggregationValue[];
}

/** یک رکورد ریز؛ values نگاشت attributeId → valueId */
export interface AggregationRecord {
  id: string;
  label: string;
  position: number;
  values: Record<string, string | null | undefined>;
}

/** گره درخت تجمیع — سازگار با validateStatistics و compareStatistics */
export interface AggregationNode {
  id: string;
  name: string;
  value: number | null;
  exhaustive: boolean;
  children: AggregationNode[];
}

/** بُعد تجمیع‌شده — سازگار با StatisticsDimension */
export interface AggregationDimension {
  id: string;
  name: string;
  exhaustive: boolean;
  categories: AggregationNode[];
}

/** حاصل تجمیع کامل یک گزارش */
export interface AggregationResult {
  total: number;
  dimensions: AggregationDimension[];
}
