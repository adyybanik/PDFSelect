import PDFDocument from 'pdfkit';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '..', 'public');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'sample.pdf');

const doc = new PDFDocument({ size: 'LETTER', margin: 64 });
doc.pipe(fs.createWriteStream(outPath));

const lorem = `Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.`;

doc.font('Times-Bold').fontSize(22).text('Quarterly Compliance Report', { align: 'center' });
doc.moveDown(0.5);
doc.font('Times-Italic').fontSize(12).text('A synthetic document for PDFSelect demo purposes', { align: 'center' });
doc.moveDown(1.5);

doc.font('Times-Roman').fontSize(11);
doc.text('1. Executive Summary', { underline: true });
doc.moveDown(0.5);
doc.text(lorem);
doc.moveDown();
doc.text(lorem);
doc.moveDown();

doc.font('Times-Bold').fontSize(13).text('2. Key Risk Disclosure');
doc.font('Times-Roman').fontSize(11);
doc.moveDown(0.5);
doc.text(lorem);
doc.moveDown();

// The "AI-extracted" target paragraph — distinct text we can reliably find.
const targetParagraph =
  'Material adverse events detected during Q2 include a sustained 14% decline in segment revenue, an unresolved supplier dispute impacting inventory availability, and heightened regulatory scrutiny of the European subsidiary. Management believes these factors, taken together, constitute a reportable risk concentration under Section 4.2 of the policy.';

doc.font('Times-Bold').text(targetParagraph, { align: 'justify' });
doc.moveDown();

doc.font('Times-Roman').fontSize(11).text(lorem);
doc.moveDown();

doc.addPage();
doc.font('Times-Bold').fontSize(13).text('3. Financial Overview');
doc.font('Times-Roman').fontSize(11);
doc.moveDown(0.5);
for (let i = 0; i < 4; i++) {
  doc.text(lorem);
  doc.moveDown();
}

doc.font('Times-Bold').fontSize(13).text('4. Forward Outlook');
doc.font('Times-Roman').fontSize(11);
doc.moveDown(0.5);
for (let i = 0; i < 3; i++) {
  doc.text(lorem);
  doc.moveDown();
}

doc.addPage();
doc.font('Times-Bold').fontSize(13).text('5. Appendix A — Methodology');
doc.font('Times-Roman').fontSize(11);
doc.moveDown(0.5);
for (let i = 0; i < 5; i++) {
  doc.text(lorem);
  doc.moveDown();
}

doc.end();
console.log(`Generated ${outPath}`);
