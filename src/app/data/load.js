export function loadData() {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/app/data.js';
    script.onload = () => window.KB_DATA ? resolve() : reject(new Error('KB_DATA failed to load'));
    script.onerror = () => reject(new Error('KB_DATA failed to load'));
    document.body.appendChild(script);
  });
}

// D91: highlight positions for the Japanese example translations, shipped as their own chunk.
// They are decoration only, so a failed load leaves the translations as plain text.
export function loadJaSpans() {
  return import('./example-ja-spans.json').then((module) => module.default, () => []);
}
