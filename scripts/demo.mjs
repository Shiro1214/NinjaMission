import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { build } from 'vite';

// Library mode inlines imported images and fonts so file:// works without a server.
const [bundle] = await build({
  configFile: false,
  publicDir: false,
  build: {
    write: false,
    lib: { entry: 'src/main.ts', name: 'NinjaMission', formats: ['iife'] },
  },
});
const js = bundle.output.find((file) => file.type === 'chunk').code;
const css = bundle.output.find((file) => file.fileName.endsWith('.css')).source;
const notices = await Promise.all(['LICENSE', 'node_modules/phaser/LICENSE.md', 'node_modules/@fontsource/fredoka/LICENSE']
  .map((file) => readFile(file, 'utf8')));
const icon = (await readFile('public/favicon.svg')).toString('base64');
const html = (await readFile('index.html', 'utf8'))
  .replace('./favicon.svg', 'data:image/svg+xml;base64,' + icon)
  .replace('</head>', () => `<style>${css}</style></head>`)
  .replace('<script type="module" src="/src/main.ts"></script>', () =>
    `<!--\n${notices.join('\n')}\n-->\n<script type="module">${js.replaceAll('</script', '<\\/script')}</script>`);
await mkdir('dist', { recursive: true });
await writeFile('dist/Ninja-Mission.html', html);
