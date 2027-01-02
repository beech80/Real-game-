// Finds every game: games/<id>/ (a folder) and drop/<name>.html (one file).
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const files = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(d, e.name)) : [join(d, e.name)]));
export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const text = (s) => s.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
const FIELDS = ['title', 'kind', 'line', 'story', 'how', 'length', 'content', 'color', 'madeBy', 'added', 'order'];
function tidy(raw, where) {
  const g = {};
  for (const k of FIELDS) if (raw[k] !== undefined && raw[k] !== '') g[k] = raw[k];
  for (const k of ['title', 'line']) if (typeof g[k] !== 'string') throw new Error(`${where}: no "${k}"`);
  for (const k of FIELDS) if (k !== 'order' && g[k] !== undefined && typeof g[k] !== 'string') throw new Error(`${where}: "${k}" must be text`);
  if (g.title.length > 40) throw new Error(`${where}: the title is longer than 40 letters`);
  if (g.color && !/^#[0-9a-f]{6}$/i.test(g.color)) throw new Error(`${where}: "color" must look like #a4552b`);
  if (g.added && !/^\d{4}-\d\d-\d\d$/.test(g.added)) throw new Error(`${where}: "added" must look like 2027-01-31`);
  return { kind: 'Game', story: g.line, how: 'The game shows you when it starts.', color: '#26323f', ...g };
}
export function folderGame(id) {
  const dir = join(root, 'games', id), where = `games/${id}`;
  if (id !== slug(id)) throw new Error(`${where}: use only small letters, numbers and dashes in the folder name`);
  if (!existsSync(join(dir, 'game.json'))) throw new Error(`${where}: no game.json`);
  if (!existsSync(join(dir, 'play/index.html'))) throw new Error(`${where}: no play/index.html`);
  let raw; try { raw = JSON.parse(readFileSync(join(dir, 'game.json'), 'utf8')); } catch (e) { throw new Error(`${where}/game.json is broken: ${e.message}`); }
  return { id, dir, play: join(dir, 'play'), ...tidy(raw, where) };
}
export function dropGame(file) {
  const where = `drop/${file}`, id = slug(file.replace(/\.html?$/i, '')), path = join(root, 'drop', file), s = readFileSync(path, 'utf8');
  if (!id) throw new Error(`${where}: give the file a name with letters in it`);
  const card = s.match(/<script[^>]*id=["']playmoth["'][^>]*>([\s\S]*?)<\/script>/i); let raw = {};
  if (card) try { raw = JSON.parse(card[1]); } catch (e) { throw new Error(`${where}: the "playmoth" card inside the file is broken: ${e.message}`); }
  raw.title ??= text(s.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '') || undefined;
  raw.line ??= text(s.match(/<meta[^>]*name=["']description["'][^>]*content="([^"]*)"/i)?.[1] || '') || (raw.title && `A new game: ${raw.title}.`);
  return { id, file: path, ...tidy(raw, where) };
}
export function allGames() {
  const g = readdirSync(join(root, 'games'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => folderGame(e.name));
  for (const f of readdirSync(join(root, 'drop'))) if (/\.html?$/i.test(f)) g.push(dropGame(f));
  const seen = new Set(); for (const x of g) { if (seen.has(x.id)) throw new Error(`two games are both called "${x.id}"`); seen.add(x.id); }
  return g.sort((a, b) => (a.order ?? 1e6) - (b.order ?? 1e6) || (b.added || '').localeCompare(a.added || '') || a.id.localeCompare(b.id));
}
export const sizeOf = (d) => files(d).reduce((a, f) => a + statSync(f).size, 0);
