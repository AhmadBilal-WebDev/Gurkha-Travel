/** Meal filter values used by hotel / package listing checkboxes. */
export const MEAL_FILTER_OPTIONS = [
  "room only",
  "breakfast",
  "bed and breakfast",
  "half board",
  "full board",
  "dinner",
];

export function normalizeBoardName(boardName) {
  if (!boardName) return "";
  return String(boardName)
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ");
}

/**
 * Map API board_name variants (e.g. "Bed & Breakfast", "BB") onto UI meal filters.
 * Check bed-and-breakfast before generic breakfast so BB does not collapse incorrectly
 * when only the BB filter is intended — callers still OR across selected filters.
 */
export function isAllMealFiltersSelected(selectedMeals) {
  return (
    Array.isArray(selectedMeals) &&
    selectedMeals.length >= MEAL_FILTER_OPTIONS.length &&
    MEAL_FILTER_OPTIONS.every((opt) => selectedMeals.includes(opt))
  );
}

export function boardMatchesMealFilters(boardName, selectedMeals) {
  if (!boardName || !selectedMeals?.length) return false;

  const board = normalizeBoardName(boardName);

  return selectedMeals.some((meal) => {
    const m = normalizeBoardName(meal);
    if (!m) return false;
    if (board === m) return true;

    if (m === "room only") {
      return board === "ro" || board.includes("room only") || board.includes("self catering");
    }
    if (m === "bed and breakfast") {
      return (
        board === "bb" ||
        board.includes("bed and breakfast") ||
        board.includes("b and b")
      );
    }
    if (m === "half board") {
      return board === "hb" || board.includes("half board");
    }
    if (m === "full board") {
      return board === "fb" || board.includes("full board") || board.includes("all inclusive");
    }
    if (m === "dinner") {
      return board.includes("dinner");
    }
    if (m === "breakfast") {
      return board.includes("breakfast");
    }
    return board.includes(m);
  });
}
