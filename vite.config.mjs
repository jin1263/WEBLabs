import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import ejs from 'ejs';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
const pages = {
    'index.html': { key: 'home' },
    'cookbook.html': { key: 'cookbook' },
    'recipe.html': { key: 'recipe' },
    'saved.html': { key: 'saved' },
};

// EJS runs in Node at development/build time; dist contains ordinary HTML.
function cooklyTemplates() {
    return {
        name: 'cookly-ejs',
        transformIndexHtml: {
            order: 'pre',
            handler(html, context) {
                const pageName = context.path.split('/').pop() || 'index.html';
                const page = pages[pageName];
                if (!page) {
                    return html;
                }
                const content = JSON.parse(
                    readFileSync(resolve(root, 'src/data/recipes.json'), 'utf8'),
                );
                const t = JSON.parse(readFileSync(resolve(root, 'src/i18n/en.json'), 'utf8'));
                return ejs
                    .render(html, { ...content, page, t }, { filename: resolve(root, pageName) })
                    .split('\n')
                    .map((line) => line.trimEnd())
                    .join('\n');
            },
        },
        configureServer(server) {
            const contentDir = resolve(root, 'src/data');
            const componentsDir = resolve(root, 'src/components');
            const i18nDir = resolve(root, 'src/i18n');
            server.watcher.add([contentDir, componentsDir, i18nDir]);
            server.watcher.on('change', (file) => {
                if (
                    file.startsWith(contentDir) ||
                    file.startsWith(componentsDir) ||
                    file.startsWith(i18nDir)
                ) {
                    server.ws.send({ type: 'full-reload' });
                }
            });
        },
    };
}

export default defineConfig({
    base: './',
    plugins: [cooklyTemplates()],
    server: { host: '127.0.0.1', port: 5173, strictPort: true, watch: { ignored: ['**/.vs/**'] } },
    preview: { host: '127.0.0.1', port: 4173, strictPort: true },
    build: {
        outDir: 'dist',
        rollupOptions: {
            input: Object.fromEntries(
                Object.keys(pages).map((name) => [name.replace('.html', ''), resolve(root, name)]),
            ),
        },
    },
});
