// The fairness type of a day (the same four kinds the distribution balances
// separately), shared by the fix menu's shift list and its "who gets what"
// list so both read the same way.

export const TYPE_LABEL = {
  holidays: "חג",
  weekends: "סופ״ש",
  thursdays: "חמישי",
  regular: "רגיל",
};

export const TYPE_CLASS = {
  holidays: "bg-amber-50 text-amber-700 border-amber-200",
  weekends: "bg-blue-50 text-blue-700 border-blue-200",
  thursdays: "bg-violet-50 text-violet-700 border-violet-200",
  regular: "bg-gray-50 text-gray-600 border-gray-200",
};

export const typeLabel = (type) => TYPE_LABEL[type] || TYPE_LABEL.regular;
export const typeClass = (type) => TYPE_CLASS[type] || TYPE_CLASS.regular;

// "יום" / "יומיים" / "N ימים"
export const gapLabel = (gap) =>
  gap === 1 ? "יום" : gap === 2 ? "יומיים" : `${gap} ימים`;