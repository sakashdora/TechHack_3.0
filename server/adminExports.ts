import { PROFILE_COLUMNS } from '../src/lib/participantProfile.js';
import { DETAIL_FIELDS } from '../src/lib/registrationDetails.js';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import type { listAdminDashboardData } from './store.js';

type Bundles = Awaited<ReturnType<typeof listAdminDashboardData>>['bundles'];

export async function exportAdminWorkbook(bundles: Bundles): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Srusti TechHack 3.0 Administration';
  const teams = workbook.addWorksheet('Registrations');
  const membersSheet = workbook.addWorksheet('Participants');
  teams.addRow([
    'Team code',
    'Team',
    'Project title',
    'Track',
    'College',
    'Status',
    'Batch',
    'Slot',
    'Leader phone',
    'Leader email',
    'Fee (INR)',
    'Lunch meals',
    'Veg',
    'Non-veg',
    'Latest UTR',
    'Registered (IST)',
    ...DETAIL_FIELDS.map(field => field.label),
    'Rules version', 'Rules acknowledged at', 'WhatsApp group confirmed at',
  ]);
  membersSheet.addRow([
    'Team code',
    'Team',
    'Slot role',
    'Participant name',
    'Team role / skill',
    'Student ID',
    'Lunch',
    'Diet',
    'College',
    'Program / level',
    ...PROFILE_COLUMNS.map(([, label]) => label),
  ]);
  for (const { registration: r, event, members, proofs } of bundles) {
    teams.addRow([
      r.teamCode,
      r.teamName,
      r.projectTitle || '',
      event.title,
      r.collegeName,
      r.status,
      r.groupName || '',
      r.slotNumber || '',
      r.leaderPhone,
      r.leaderEmail,
      r.totalFee,
      r.lunchCount,
      r.vegCount,
      r.nonVegCount,
      proofs[0]?.utrNumber || '',
      new Date(r.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
      ...DETAIL_FIELDS.map(field => r.details?.[field.key] || ''),
      r.details?.rulesVersion || '', r.details?.acceptedAt || '', r.details?.whatsappJoinedAt || '',
    ]);
    for (const m of members) {
      membersSheet.addRow([
        r.teamCode,
        r.teamName,
        m.slotRole,
        m.fullName,
        m.memberRole,
        m.participantId,
        m.wantsLunch ? 'Yes' : 'No',
        m.dietType,
        m.collegeOverride || '',
        m.academicLevel,
        ...PROFILE_COLUMNS.map(([key]) => m.profile?.[key] || ''),
      ]);
    }
  }
  for (const sheet of [teams, membersSheet]) {
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: sheet.rowCount, column: sheet.columnCount } };
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    sheet.columns.forEach((column) => {
      column.width = 24;
      column.alignment = { vertical: 'top', wrapText: true };
    });
    sheet.getRow(1).height = 30;
  }
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export function exportAdminPdf(bundles: Bundles): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 42 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.fontSize(20).fillColor('#0F172A').text('Srusti TechHack 3.0 Registrations');
    doc
      .fontSize(10)
      .fillColor('#334155')
      .text(`${bundles.length} matching teams | Generated ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`);
    doc.moveDown().text('Private administrator report. Contains registration and team roster information.');
    if (!bundles.length) doc.moveDown().text('No registrations match these filters.');
    for (const { registration: r, event, members, proofs } of bundles) {
      doc.addPage();
      doc.fontSize(18).fillColor('#0F172A').text(`${r.teamCode} - ${r.teamName}`);
      doc.moveDown().fontSize(11).fillColor('#1E293B');
      for (const line of [
        event.title,
        ...(r.projectTitle ? [`Project: ${r.projectTitle}`] : []),
        `College: ${r.collegeName}`,
        `Status: ${r.status} | Batch: ${r.groupName || '-'} | Slot: ${r.slotNumber || '-'}`,
        `Leader: ${r.leaderEmail} | ${r.leaderPhone}`,
        `Fee: INR ${r.totalFee} | Lunch: ${r.vegCount} veg / ${r.nonVegCount} non-veg`,
        ...(proofs[0]?.utrNumber ? [`UTR: ${proofs[0].utrNumber}`] : []),
        `WhatsApp group: ${r.details?.whatsappJoinedAt ? 'confirmed by leader' : 'not confirmed'}`,
      ]) {
        doc.text(line).moveDown(0.5);
      }
      doc.moveDown().fontSize(14).text('Team roster').moveDown(0.5).fontSize(11);
      for (const m of members) {
        const collegeAndCourse = [m.collegeOverride, m.academicLevel].filter(Boolean).join(' | ');
        doc
          .text(
            `${m.slotRole}: ${m.fullName}\nRole: ${m.memberRole} | Student ID: ${m.participantId}\n${collegeAndCourse}\n${PROFILE_COLUMNS.map(([key, label]) => label + ': ' + (m.profile?.[key] || '')).join(' | ')}\nLunch: ${m.wantsLunch ? m.dietType : 'No'}`
          )
          .moveDown();
      }
    }
    doc.end();
  });
}
