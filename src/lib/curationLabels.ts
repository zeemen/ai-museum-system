// Client-safe — no server imports
//
// 展区/单元/子分区编号规范 —— 与「01 策划大纲」保持一致的单一事实来源。
// 各阶段(尤其「02 展示空间」各模块)统一从此处取号，避免编号口径漂移。

const CH_NUMS = [
  "零", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十",
  "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十",
];

export const getChNum = (n: number): string => CH_NUMS[n] ?? String(n);

// 展区编号：首个为「序厅」，末个为「第N展区（尾厅）」，其余为「第N展区」
export const getAreaLabel = (idx: number, total: number): string => {
  if (idx === 0) return "序厅";
  if (idx === total - 1) return `第${getChNum(idx + 1)}展区（尾厅）`;
  return `第${getChNum(idx + 1)}展区`;
};

// 单元编号：第N单元
export const getUnitLabel = (idx: number): string => `第${getChNum(idx + 1)}单元`;

// 子分区编号：子分区N
export const getSpLabel = (idx: number): string => `子分区${getChNum(idx + 1)}`;
