import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateAppMarkers } from './html-markers.js';

export const DEFAULT_LOCALE = 'ja';
export const PREFILL_LOCALE = 'ja';
export function readLocales(root = process.cwd()) {
  return Object.fromEntries(readdirSync(resolve(root, 'src/i18n')).filter(name => name.endsWith('.json')).sort().map(name => [
    name.slice(0, -5), JSON.parse(readFileSync(resolve(root, 'src/i18n', name), 'utf8')),
  ]));
}
export const esc = value => String(value).replace(/[&<>"]/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
})[character]);
export function fillHtml(html, messages, { references = false } = {}) {
  const result = html.replace(/\{\{([a-z0-9_.]+)(?:\|([^{}]+))?\}\}/g, (_, key, text) => {
    if (!Object.hasOwn(messages, key)) throw new Error(`Unknown i18n HTML key: ${key}`);
    const params = Object.fromEntries(text ? text.split(',').map(part => part.split('=', 2)) : []);
    const value = messages[key].replace(/\{([A-Za-z_]+)\}/g, (_, name) => {
      if (!(name in params)) throw new Error(`Missing HTML parameter ${name} for ${key}`);
      if (!params[name].startsWith('@')) return params[name];
      if (!references) throw new Error(`Referenced parameter is overview-only: ${key}`);
      const target = params[name].slice(1);
      if (!Object.hasOwn(messages, target)) throw new Error(`Unknown i18n HTML key: ${target}`);
      return messages[target];
    });
    return esc(value);
  });
  if (result.includes('{{')) throw new Error('Unresolved i18n HTML placeholder');
  return result;
}
// D71: keep existing bookmarks working with the same Japanese HTML.
const overviewPaths = ['/', '/ja/', '/ko/'];

function renderOverview(html, locales, siteOrigin) {
  const expanded = html.replaceAll('{{@canonical}}', esc(siteOrigin + '/'));
  return fillHtml(expanded, locales[DEFAULT_LOCALE], { references: true });
}

export function i18nHtml({ siteOrigin }) {
  const locales = readLocales();
  return {
    name: 'kanji-bridge-i18n-html',
    transformIndexHtml: {
      order: 'pre',
      handler(html, context) {
        if (context.path === '/app/index.html' || context.filename?.replaceAll('\\', '/').endsWith('/app/index.html')) {
          validateAppMarkers(html);
          return fillHtml(html, locales[PREFILL_LOCALE]);
        }
        return html;
      },
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const root = bundle['index.html'];
        if (!root) throw new Error('Vite did not emit the overview template');
        root.source = renderOverview(String(root.source), locales, siteOrigin);
        for (const path of overviewPaths.slice(1)) {
          this.emitFile({ type: 'asset', fileName: path.slice(1) + 'index.html', source: root.source });
        }
      },
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = req.url.split('?')[0];
        const overview = overviewPaths.some(base => path === base || path === base + 'index.html');
        if (!overview || (req.method !== 'GET' && req.method !== 'HEAD')) return next();
        try {
          const template = readFileSync(resolve(server.config.root, 'index.html'), 'utf8');
          const transformed = await server.transformIndexHtml('/index.html', template);
          const html = transformed.replace(/<script type="module" src="\/@vite\/client"><\/script>\s*/g, '');
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(req.method === 'HEAD' ? undefined : renderOverview(html, locales, siteOrigin));
        } catch (error) {
          next(error);
        }
      });
    },
  };
}
