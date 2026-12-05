// Reads the HLD in the browser. Supports Word (.docx), PDF, and text/markdown.
export async function hldText(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.docx')) {
    const mammoth = await import('mammoth/mammoth.browser');
    const r = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return r.value;
  }
  if (name.endsWith('.pdf')) {
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    let out = '';
    for (let i = 1; i <= doc.numPages; i++) { const p = await doc.getPage(i); const t = await p.getTextContent(); out += t.items.map((x) => ('str' in x ? x.str : '')).join(' ') + '\n'; }
    return out;
  }
  return await file.text();
}
export function hldSummary(text: string) {
  const cr = (text.match(/CR-\d{4}-\d{3}/) || [''])[0];
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const rules = lines.filter((l) => /^BR-\d+/i.test(l)).length;
  const words = text.split(/\s+/).filter(Boolean).length;
  return { cr, rules, words, sections: lines.filter((l) => /^\d+\.\s+[A-Z]/.test(l)).length };
}
