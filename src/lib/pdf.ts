import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'

export interface PdfRecord {
  employeeId: string | null
  name: string
  department?: string | null
  designation?: string | null
  date: string
  checkIn: string | null
  checkOut: string | null
  workHours: number | null
  overtime: number | null
  lateMinutes: number | null
  earlyExitMinutes: number | null
  status: string
  location?: string | null
  source?: string | null
}

const STATUS_COLORS: Record<string, [number, number, number]> = {
  PRESENT: [0.06, 0.6, 0.4],
  LATE: [0.9, 0.6, 0.05],
  ABSENT: [0.8, 0.2, 0.3],
  HALF_DAY: [0.45, 0.3, 0.8],
}

export async function buildAttendancePdf(opts: {
  title: string
  subtitle?: string
  records: PdfRecord[]
}): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const pageW = 842 // A4 landscape
  const pageH = 595
  const margin = 32
  let page = doc.addPage([pageW, pageH])
  let y = pageH - margin

  const writeText = (text: string, x: number, size: number, f: typeof font, color: [number, number, number] = [0.1, 0.1, 0.12]) => {
    page.drawText(text, { x, y, size, font: f, color: rgb(color[0], color[1], color[2]) })
  }

  // Header
  writeText('GS3D Printing', margin, 20, bold, [0.03, 0.5, 0.6])
  y -= 24
  writeText(opts.title, margin, 14, bold)
  y -= 18
  if (opts.subtitle) {
    writeText(opts.subtitle, margin, 10, font, [0.4, 0.4, 0.45])
    y -= 14
  }
  writeText(`Generated: ${new Date().toLocaleString('en-US')}`, margin, 9, font, [0.5, 0.5, 0.55])
  y -= 18

  // Table headers
  const cols = [
    { key: 'employeeId', label: 'Emp ID', w: 55 },
    { key: 'name', label: 'Name', w: 110 },
    { key: 'department', label: 'Dept', w: 70 },
    { key: 'date', label: 'Date', w: 70 },
    { key: 'checkIn', label: 'In', w: 50 },
    { key: 'checkOut', label: 'Out', w: 50 },
    { key: 'workHours', label: 'Hrs', w: 40 },
    { key: 'late', label: 'Late', w: 45 },
    { key: 'status', label: 'Status', w: 75 },
    { key: 'location', label: 'Location', w: 130 },
  ]
  const rowH = 18
  const headerY = y
  page.drawRectangle({ x: margin, y: y - 4, width: pageW - margin * 2, height: rowH, color: rgb(0.94, 0.97, 0.98) })
  let cx = margin + 6
  for (const c of cols) {
    writeText(c.label, cx, 9, bold, [0.25, 0.35, 0.4])
    cx += c.w
  }
  y -= rowH + 4

  const fmtTime = (iso: string | null) => iso ? new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }) : '-'
  const fmtH = (h: number | null) => h != null ? h.toFixed(1) : '-'
  const fmtLoc = (r: PdfRecord) => r.location || (r.inLat != null ? '' : '')

  for (let i = 0; i < opts.records.length; i++) {
    const r = opts.records[i]
    if (y < margin + rowH + 20) {
      page = doc.addPage([pageW, pageH])
      y = pageH - margin
    }
    if (i % 2 === 1) {
      page.drawRectangle({ x: margin, y: y - 4, width: pageW - margin * 2, height: rowH, color: rgb(0.98, 0.99, 0.99) })
    }
    cx = margin + 6
    const cells: Record<string, string> = {
      employeeId: r.employeeId || '-',
      name: r.name.slice(0, 18),
      department: (r.department || '-').slice(0, 12),
      date: r.date,
      checkIn: fmtTime(r.checkIn),
      checkOut: fmtTime(r.checkOut),
      workHours: fmtH(r.workHours),
      late: r.lateMinutes ? `${r.lateMinutes}m` : '-',
      status: r.status,
      location: r.location || '-',
    }
    for (const c of cols) {
      const color: [number, number, number] = c.key === 'status' ? (STATUS_COLORS[r.status] || [0.3, 0.3, 0.35]) : [0.15, 0.15, 0.2]
      const f = c.key === 'status' ? bold : font
      writeText((cells[c.key] || '').slice(0, 22), cx, 8.5, f, color)
      cx += c.w
    }
    y -= rowH
  }

  // Footer summary
  y -= 14
  const present = opts.records.filter((r) => r.status === 'PRESENT').length
  const late = opts.records.filter((r) => r.status === 'LATE').length
  const absent = opts.records.filter((r) => r.status === 'ABSENT').length
  writeText(`Summary: ${opts.records.length} records · ${present} present · ${late} late · ${absent} absent`, margin, 9, font, [0.35, 0.4, 0.45])

  return doc.save()
}
