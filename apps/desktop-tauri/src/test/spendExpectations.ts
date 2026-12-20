// 通过系统的货币规则独立计算给定金额，避免将金额校验绑定到美式美元前缀。
export const expectedUsd = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
}).format;

// 查询金额时保留 Intl 在数字和符号之间插入的不换行空格，避免正反断言都误判。
export function usdText(value: number) {
  return [expectedUsd(value), { collapseWhitespace: false }] as const;
}

// 趋势数据按 UTC 自然日分桶，展示顺序和月份名称由当前地区决定。
export function expectedSpendDate(day: string): string {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: "UTC", year: "numeric", month: "short", day: "numeric",
  }).format(new Date(`${day}T00:00:00Z`));
}
