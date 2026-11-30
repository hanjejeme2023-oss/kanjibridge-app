import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateAppMarkers } from './html-markers.js';

export const DEFAULT_LOCALE = 'en';
export const PREFILL_LOCALE = 'en';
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
export const overviewPath = code => code === DEFAULT_LOCALE ? '/' : '/' + code + '/';

function renderOverview(html, code, locales, siteOrigin) {
  const home = overviewPath(code);
  const alternates = Object.keys(locales).map(language =>
    '<link rel="alternate" hreflang="' + esc(language) + '" href="' + esc(siteOrigin + overviewPath(language)) + '">'
  );
  alternates.push('<link rel="alternate" hreflang="x-default" href="' + esc(siteOrigin + '/') + '">');
  const links = Object.entries(locales).map(([language, messages]) => {
    const current = language === code ? ' aria-current="page"' : '';
    return '<a href="' + esc(overviewPath(language)) + '" hreflang="' + esc(language)
      + '" lang="' + esc(language) + '"' + current + '>' + esc(messages['meta.native_name']) + '</a>';
  });
  const fragments = {
    alternates: alternates.join('\n'),
    langlinks: links.join(' '),
    notice: code === 'ja' ? '' : '<p class="content-note">{{notice.content_ja}}</p>',
  };
  const values = { lang: code, home, start: '/app/?lang=' + encodeURIComponent(code), canonical: siteOrigin + home };
  const expanded = html
    .replace(/<!--@(alternates|langlinks|notice)-->/g, (_, key) => fragments[key])
    .replace(/\{\{@(lang|home|start|canonical)\}\}/g, (_, key) => esc(values[key]));
  if (expanded.includes('<!--@')) throw new Error('Unresolved overview marker');
  return fillHtml(expanded, locales[code], { references: true });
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
        const html = String(root.source);
        for (const code of Object.keys(locales)) {
          const source = renderOverview(html, code, locales, siteOrigin);
          if (code === DEFAULT_LOCALE) root.source = source;
          else this.emitFile({ type: 'asset', fileName: code + '/index.html', source });
        }
      },
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = req.url.split('?')[0];
        const code = Object.keys(locales).find(language => path === overviewPath(language) || path === overviewPath(language) + 'index.html');
        if (!code || (req.method !== 'GET' && req.method !== 'HEAD')) return next();
        try {
          const template = readFileSync(resolve(server.config.root, 'index.html'), 'utf8');
          const transformed = await server.transformIndexHtml('/index.html', template);
          const html = transformed.replace(/<script type="module" src="\/@vite\/client"><\/script>\s*/g, '');
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(req.method === 'HEAD' ? undefined : renderOverview(html, code, locales, siteOrigin));
        } catch (error) {
          next(error);
        }
      });
    },
  };
}
