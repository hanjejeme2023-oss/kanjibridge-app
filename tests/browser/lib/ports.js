// Ports of the two test servers. The defaults are what CI uses. A second Claude Code session on the same PC sets
// KB_PREVIEW_PORT / KB_BASELINE_PORT (4400–4499) so that the two sessions never share a server.
export const PREVIEW_PORT = Number(process.env.KB_PREVIEW_PORT || 4173);
export const BASELINE_PORT = Number(process.env.KB_BASELINE_PORT || 4174);
export const PREVIEW_ORIGIN = `http://127.0.0.1:${PREVIEW_PORT}`;
export const BASELINE_ORIGIN = `http://127.0.0.1:${BASELINE_PORT}`;

// Dedicated signed-out parity build; never shares the configured production preview.
export const PARITY_PORT = Number(process.env.KB_PARITY_PORT || 4413);
export const PARITY_ORIGIN = `http://127.0.0.1:${PARITY_PORT}`;
