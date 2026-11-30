import { expect } from '@playwright/test';

// HANDOFF Note 21: app v2 has subpixel nav clipping; allow at most 1 CSS px per side.
export const NAV_VISIBILITY_OVERFLOW_PX = 1;

export async function selectedNavOverflow(page) {
  return page.evaluate(() => {
    const nav = document.querySelector('#nav');
    const selected = nav.querySelector('button.on');
    if (!selected) throw new Error('No selected nav button');
    const box = nav.getBoundingClientRect();
    const button = selected.getBoundingClientRect();
    return {
      left: Math.max(0, box.left - button.left),
      right: Math.max(0, button.right - box.right),
      top: Math.max(0, box.top - button.top),
      bottom: Math.max(0, button.bottom - box.bottom),
    };
  });
}

export async function assertClickedNavVisible(page, view) {
  const overflow = await selectedNavOverflow(page);
  expect(Math.max(...Object.values(overflow)), `${view}: nav clipping after click ${JSON.stringify(overflow)}`)
    .toBeLessThanOrEqual(NAV_VISIBILITY_OVERFLOW_PX);
}
