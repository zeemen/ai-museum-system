// Client-safe — no server imports
//
// 部分/单元/组编号规范 —— 与「01 策划大纲」保持一致的单一事实来源。
// 各阶段(尤其「02 展示空间」各模块)统一从此处取号，避免编号口径漂移。

const CH_NUMS = [
  "零", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十",
  "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十",
];

export const getChNum = (n: number): string => CH_NUMS[n] ?? String(n);

// 部分编号：首个为「序厅」，末个为「尾厅」，中间从「第一部分」起顺序编号
// 例（共5项）：序厅、第一部分、第二部分、第三部分、尾厅
export const getAreaLabel = (idx: number, total: number): string => {
  if (idx === 0) return "序厅";
  if (idx === total - 1) return "尾厅";
  return `第${getChNum(idx)}部分`;
};

// 单元编号：第N单元
export const getUnitLabel = (idx: number): string => `第${getChNum(idx + 1)}单元`;

// 组编号：组N
export const getSpLabel = (idx: number): string => `组${getChNum(idx + 1)}`;
