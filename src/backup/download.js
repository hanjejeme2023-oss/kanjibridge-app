import { createBackup, filename } from './records.js';

// Anchor + Blob is supported by desktop Chrome and iOS Safari. Keep the URL
// alive long enough for Safari to hand the download to its file UI.
export async function downloadBackup(values) {
  const file = await createBackup(values);
  const url = URL.createObjectURL(new Blob([JSON.stringify(file,null,2)+'\n'],{type:'application/json'}));
  const link = document.createElement('a');
  link.href = url; link.download = filename(new Date(file.createdAt));
  document.body.append(link);
  try { link.click(); } finally { link.remove();setTimeout(() => URL.revokeObjectURL(url),60000); }
}
