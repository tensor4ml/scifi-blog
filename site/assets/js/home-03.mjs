export const categories = {review:'REVIEWS', author:'AUTHORS', wishlist:'WISHLIST', essay:'ESSAYS'};

export function groupPosts(posts) {
  const groups = Object.fromEntries(Object.keys(categories).map(key => [key, []]));
  for (const post of posts) {
    if (Object.hasOwn(groups, post.category)) groups[post.category].push(post);
  }
  return groups;
}

export function pageFor(posts, requested = 1) {
  const total = Math.ceil(posts.length / 10);
  const page = Math.max(1, Math.min(total, requested));
  const start = (page - 1) * 10;
  return {page, total, items: posts.slice(start, start + 10)};
}

export function formatDate(date) {
  return date.slice(0, 10).replaceAll('-', '.');
}
