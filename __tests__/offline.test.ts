import fs from 'node:fs';
import path from 'node:path';

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));

describe('offline-first', () => {
  it('app code makes no network requests and loads no remote content', () => {
    const offenders = walk(path.join(__dirname, '..', 'src'))
      .filter((f) => /\.(tsx?|json)$/.test(f))
      .filter((f) => {
        const text = fs.readFileSync(f, 'utf8');
        return /\bfetch\(|XMLHttpRequest|WebSocket|axios|https?:\/\/(?!\/)/.test(text);
      });
    expect(offenders).toEqual([]);
  });
});
