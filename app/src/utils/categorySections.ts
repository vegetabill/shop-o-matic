import { Category, Item } from '../types';

export interface CategorySection {
  title: string;
  data: Item[];
}

const PRIORITY_ORDER: Record<string, number> = { high: 0, none: 1, low: 2 };

// Need Now first, then no priority, then On Sale. Array#sort is stable, so
// items with the same priority keep their incoming order.
export const byPriority = (a: Item, b: Item) =>
  (PRIORITY_ORDER[a.priority] ?? 2) - (PRIORITY_ORDER[b.priority] ?? 2);

// Reorders `categories` (already in the household's default order) so the ids
// in `orderIds` come first, in that order, followed by every other category in
// its default order. Ids that don't match a category are ignored.
export function orderCategories(categories: Category[], orderIds: number[] = []): Category[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const ordered: Category[] = [];
  const seen = new Set<number>();
  for (const id of orderIds) {
    const cat = byId.get(id);
    if (cat && !seen.has(id)) {
      ordered.push(cat);
      seen.add(id);
    }
  }
  return [...ordered, ...categories.filter((c) => !seen.has(c.id))];
}

// Groups items into one section per category with at least one item, in the
// order of `orderedCategories`, with "Uncategorized" always first. Items
// whose category isn't in `orderedCategories` count as uncategorized.
export function buildCategorySections(
  items: Item[],
  orderedCategories: Category[],
): CategorySection[] {
  const known = new Set(orderedCategories.map((c) => c.id));
  const grouped = new Map<number, Item[]>();
  const uncategorized: Item[] = [];

  for (const item of items) {
    if (item.category_id && known.has(item.category_id)) {
      const list = grouped.get(item.category_id) ?? [];
      list.push(item);
      grouped.set(item.category_id, list);
    } else {
      uncategorized.push(item);
    }
  }

  const sections: CategorySection[] = orderedCategories
    .filter((cat) => (grouped.get(cat.id)?.length ?? 0) > 0)
    .map((cat) => ({ title: cat.name, data: [...grouped.get(cat.id)!].sort(byPriority) }));

  if (uncategorized.length > 0) {
    sections.unshift({ title: 'Uncategorized', data: [...uncategorized].sort(byPriority) });
  }
  return sections;
}
