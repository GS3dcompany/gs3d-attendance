'use client'

import { useRef, useState } from 'react'
import { apiFetch } from '@/lib/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import {
  FileSpreadsheet,
  Download,
  Upload,
  FileDown,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Info,
  FileUp,
} from 'lucide-react'

export function ImportExport() {
  const now = new Date()
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)
  const [file, setFile] = useState<File | null>(null)
  const [importing, setImporting] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [result, setResult] = useState<{ imported: number; skipped: number; errors: string[] } | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const handleFile = (f: File | null) => {
    if (!f) return
    const name = f.name.toLowerCase()
    if (!name.endsWith('.xlsx') && !name.endsWith('.xls') && !name.endsWith('.csv')) {
      toast.error('Invalid file type', { description: 'Please upload an .xlsx, .xls or .csv file.' })
      return
    }
    setFile(f)
    setResult(null)
  }

  const handleImport = async () => {
    if (!file) return
    setImporting(true)
    setResult(null)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await apiFetch<{ imported: number; skipped: number; errors: string[] }>(
        '/api/attendance/import',
        { method: 'POST', body: fd }
      )
      setResult(res)
      if (res.imported > 0) {
        toast.success('Import complete', { description: `${res.imported} record(s) imported successfully.` })
      } else {
        toast.warning('Nothing imported', { description: 'No valid records were found in the file.' })
      }
      setFile(null)
      if (fileRef.current) fileRef.current.value = ''
    } catch (e: any) {
      toast.error('Import failed', { description: e?.message })
    } finally {
      setImporting(false)
    }
  }

  const handleExport = async (which: 'all' | 'month') => {
    setExporting(true)
    try {
      const url = which === 'month' ? `/api/attendance/export?month=${month}` : '/api/attendance/export'
      const res = await fetch(url, { credentials: 'same-origin' })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j.error || `Export failed (${res.status})`)
      }
      const blob = await res.blob()
      const a = document.createElement('a')
      const disposition = res.headers.get('Content-Disposition') || ''
      const match = disposition.match(/filename="([^"]+)"/)
      a.href = URL.createObjectURL(blob)
      a.download = match ? match[1] : 'attendance.xlsx'
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(a.href)
      toast.success('Export ready', { description: 'Your Excel file has been downloaded.' })
    } catch (e: any) {
      toast.error('Export failed', { description: e?.message })
    } finally {
      setExporting(false)
    }
  }

  const handleTemplate = async () => {
    try {
      const res = await fetch('/api/attendance/template', { credentials: 'same-origin' })
      if (!res.ok) throw new Error('Could not download template')
      const blob = await res.blob()
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'attendance-template.xlsx'
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(a.href)
      toast.success('Template downloaded')
    } catch (e: any) {
      toast.error('Download failed', { description: e?.message })
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Import / Export</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Bulk manage attendance data with Excel files. Admin access only.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Import */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <FileUp className="h-4 w-4 text-primary" /> Import Daily Attendance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files?.[0] ?? null) }}
              className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                dragOver ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-accent/40'
              }`}
            >
              <FileSpreadsheet className="h-10 w-10 text-primary/70 mb-2" />
              <p className="text-sm font-medium">{file ? file.name : 'Drop your Excel file here'}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Supports .xlsx, .xls, .csv</p>
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
              />
              <Button variant="outline" size="sm" className="mt-3" onClick={() => fileRef.current?.click()}>
                <Upload className="h-4 w-4 mr-1.5" /> Choose file
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <Button onClick={handleImport} disabled={!file || importing} className="flex-1">
                {importing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                {importing ? 'Importing…' : 'Import Attendance'}
              </Button>
              <Button variant="outline" onClick={handleTemplate}>
                <FileDown className="h-4 w-4 mr-1.5" /> Template
              </Button>
            </div>

            {result && (
              <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-3">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Import result
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">Imported: {result.imported}</Badge>
                  <Badge className="bg-amber-100 text-amber-700 border-amber-200">Skipped: {result.skipped}</Badge>
                </div>
                {result.errors.length > 0 && (
                  <div className="max-h-32 overflow-y-auto scroll-thin rounded-md bg-background p-2 text-xs">
                    {result.errors.slice(0, 20).map((err, i) => (
                      <div key={i} className="flex items-start gap-1.5 py-0.5 text-muted-foreground">
                        <AlertTriangle className="h-3 w-3 mt-0.5 text-amber-500 shrink-0" /> {err}
                      </div>
                    ))}
                    {result.errors.length > 20 && <div className="text-muted-foreground pt-1">…and {result.errors.length - 20} more</div>}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Export */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Download className="h-4 w-4 text-primary" /> Export Attendance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Download attendance records as an Excel spreadsheet. Choose a specific month or export everything.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="exp-month">Month to export</Label>
              <Input id="exp-month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-[180px]" />
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button onClick={() => handleExport('month')} disabled={exporting} className="flex-1">
                {exporting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
                Export {month}
              </Button>
              <Button variant="outline" onClick={() => handleExport('all')} disabled={exporting} className="flex-1">
                <Download className="h-4 w-4 mr-2" /> Export All
              </Button>
            </div>
            <div className="rounded-lg bg-primary/5 border border-primary/15 p-3 text-xs text-muted-foreground flex gap-2">
              <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <span>Exports include employee name, ID, department, date, check-in/out times, work hours, status and source. Data extraction is restricted to admins.</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Format guide */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2"><Info className="h-4 w-4 text-primary" /> File Format Guide</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-3">
            The import file should have the following columns. Download the template for a ready-to-use sample pre-filled with your employees.
          </p>
          <div className="overflow-x-auto scroll-thin rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/60">
                <tr>
                  {['Employee ID', 'Name', 'Date (YYYY-MM-DD)', 'Check In (HH:MM)', 'Check Out (HH:MM)', 'Status', 'Notes'].map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-medium text-muted-foreground whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-border">
                  <td className="px-3 py-2 font-mono text-xs">GS-002</td>
                  <td className="px-3 py-2">Rahul Sharma</td>
                  <td className="px-3 py-2 font-mono text-xs">2024-08-04</td>
                  <td className="px-3 py-2 font-mono text-xs">09:05</td>
                  <td className="px-3 py-2 font-mono text-xs">18:10</td>
                  <td className="px-3 py-2">PRESENT</td>
                  <td className="px-3 py-2 text-muted-foreground">—</td>
                </tr>
                <tr className="border-t border-border">
                  <td className="px-3 py-2 font-mono text-xs">GS-003</td>
                  <td className="px-3 py-2">Priya Patel</td>
                  <td className="px-3 py-2 font-mono text-xs">2024-08-04</td>
                  <td className="px-3 py-2 font-mono text-xs">10:15</td>
                  <td className="px-3 py-2 font-mono text-xs">18:00</td>
                  <td className="px-3 py-2">LATE</td>
                  <td className="px-3 py-2 text-muted-foreground">Traffic</td>
                </tr>
                <tr className="border-t border-border">
                  <td className="px-3 py-2 font-mono text-xs">GS-004</td>
                  <td className="px-3 py-2">Amit Kumar</td>
                  <td className="px-3 py-2 font-mono text-xs">2024-08-04</td>
                  <td className="px-3 py-2 text-muted-foreground">—</td>
                  <td className="px-3 py-2 text-muted-foreground">—</td>
                  <td className="px-3 py-2">LEAVE</td>
                  <td className="px-3 py-2 text-muted-foreground">Approved</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            Valid status values: <code className="font-mono">PRESENT</code>, <code className="font-mono">LATE</code>, <code className="font-mono">HALF_DAY</code>, <code className="font-mono">ABSENT</code>, <code className="font-mono">LEAVE</code>. If status is left blank, it is auto-calculated from check-in/out times. Unknown Employee IDs are skipped and reported in the result.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
