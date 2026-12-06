import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// The daily publisher can add entries without tags. Fill them from the articles
// before deploying, without modifying any article or changing the archive order.
const directory = process.argv[2] ?? 'public/foskia/posts';
const indexPath = join(directory, 'index.json');
const archive = JSON.parse(readFileSync(indexPath, 'utf8'));
let added = 0;
for (const edition of archive.editions) {
  if (Array.isArray(edition.tags) && edition.tags.length) continue;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(edition.date)) {
    throw new Error('Invalid FoskIA edition date: ' + edition.date);
  }
  const post = JSON.parse(readFileSync(join(directory, edition.date + '.json'), 'utf8'));
  if (post.date !== edition.date || !Array.isArray(post.sections)) {
    throw new Error('Invalid FoskIA edition: ' + edition.date);
  }
  edition.tags = [...new Set(post.sections
    .filter(section => typeof section?.category === 'string' && section.category && section.items?.length)
    .map(section => section.category))];
  if (!edition.tags.length) throw new Error('No categories for FoskIA edition: ' + edition.date);
  added++;
}
if (added) writeFileSync(indexPath, JSON.stringify(archive, null, 2) + '\n');
console.log('FoskIA: category tags restored for ' + added + ' editions.');
