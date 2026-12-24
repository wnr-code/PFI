// One transient intent lets category links work both within Community and from fanpages.
export const COMMUNITY_CATEGORY_INTENT = 'pfi:community-category-intent';

export function openCommunityCategory(category, goTo = () => {}) {
  if (!category) return;
  try { sessionStorage.setItem(COMMUNITY_CATEGORY_INTENT, category); } catch { /* storage disabled */ }
  goTo('komunitas');
  window.dispatchEvent(new CustomEvent(COMMUNITY_CATEGORY_INTENT, { detail: category }));
}

export function consumeCommunityCategory() {
  try {
    const category = sessionStorage.getItem(COMMUNITY_CATEGORY_INTENT);
    sessionStorage.removeItem(COMMUNITY_CATEGORY_INTENT);
    return category;
  } catch { return null; }
}
