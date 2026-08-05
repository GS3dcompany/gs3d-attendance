'use client'

import { useRef, useState } from 'react'
import { apiFetch } from '@/lib/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'
import { FileSpreadsheet, Download, Upload, FileDown, CheckCircle2, AlertTriangle, Loader2, Info, FileUp, FileText } from 'lucide-react'

export function ImportExport() {
  const now = new Date()
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)
  const [file, setFile] = useState<File | null>(null)
  const [importing, setImporting] = useState(false)
  const [exporting, setExporting] = useState<string | null>(null)
  const [result, setResult] = useState<{ imported: number; skipped: number; errors: string[] } | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const handleFile = (f: File | null) => {
    if (!f) return
    const name = f.name.toLowerCase()
    if (!name.endsWith('.xlsx') && !name.endsWith('.xls') && !name.endsWith('.csv')) { toast.error('Invalid file type', { description: 'Please upload .xlsx, .xls or .csv' }); return }
    setFile(f); setResult(null)
  }
  const handleImport = async () => {
    if (!file) return; setImporting(true); setResult(null)
    try { const fd = new FormData(); fd.append('file', file); const res = await apiFetch<{ imported: number; skipped: number; errors: string[] }>('/api/attendance/import', { method: 'POST', body: fd }); setResult(res); toast.success('Import complete', { description: `${res.imported} record(s) imported.` }); setFile(null); if (fileRef.current) fileRef.current.value = '' }
    catch (e: any) { toast.error('Import failed', { description: e?.message }) } finally { setImporting(false) }
  }
  const handleExport = async (fmt: 'xlsx' | 'csv' | 'pdf', scope: 'month' | 'all') => {
    const key = `${fmt}-${scope}`; setExporting(key)
    try {
      const base = fmt === 'xlsx' ? '/api/attendance/export' : fmt === 'csv' ? '/api/attendance/export-csv' : '/api/attendance/export-pdf'
      const url = scope === 'month' ? `${base}?month=${month}` : base
      const res = await fetch(url, { credentials: 'same-origin' })
      if (!res.ok) throw new Error('Export failed')
      const blob = await res.blob()
      const a = document.createElement('a'); const cd = res.headers.get('Content-Disposition') || ''
      a.href = URL.createObjectURL(blob); a.download = cd.match(/filename="([^"]+)"/)?.[1] || `attendance.${fmt === 'xlsx' ? 'xlsx' : fmt === 'csv' ? 'csv' : 'pdf'}`; a.click(); URL.revokeObjectURL(a.href)
      toast.success('Export downloaded')
    } catch (e: any) { toast.error(e?.message) } finally { setExporting(null) }
  }
  const handleTemplate = async () => {
    try { const res = await fetch('/api/attendance/template', { credentials: 'same-origin' }); const blob = await res.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'attendance-template.xlsx'; a.click(); URL.revokeObjectURL(a.href); toast.success('Template downloaded') }
    catch (e: any) { toast.error(e?.message) }
  }

  const fmtIcon = (fmt: string) => fmt === 'xlsx' ? <FileSpreadsheet className="h-4 w-4 mr-1.5 text-emerald-600" /> : fmt === 'csv' ? <FileText className="h-4 w-4 mr-1.5 text-sky-600" /> : <FileDown className="h-4 w-4 mr-1.5 text-rose-600" />

  return (
    <div className="space-y-6">
      <div><h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Import / Export</h1><p className="text-sm text-muted-foreground mt-0.5">Bulk manage attendance data. Admin access only.</p></div>

      <Tabs defaultValue="export">
        <TabsList><TabsTrigger value="export"><Download className="h-3.5 w-3.5 mr-1.5" /> Export</TabsTrigger><TabsTrigger value="import"><FileUp className="h-3.5 w-3.5 mr-1.5" /> Import</TabsTrigger></TabsList>

        <TabsContent value="export" className="mt-4">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="glass lg:col-span-2"><CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Download className="h-4 w-4 text-primary" /> Export Attendance</CardTitle></CardHeader><CardContent className="space-y-4">
              <div className="space-y-1.5"><Label>Month to export</Label><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-[180px]" /></div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(['xlsx', 'csv', 'pdf'] as const).map((fmt) => (
                  <div key={fmt} className="rounded-xl border border-border p-3 space-y-2">
                    <div className="flex items-center text-sm font-medium">{fmtIcon(fmt)} {fmt.toUpperCase()}</div>
                    <Button variant="outline" size="sm" className="w-full" onClick={() => handleExport(fmt, 'month')} disabled={!!exporting}>{exporting === `${fmt}-month` ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Download className="h-3.5 w-3.5 mr-1.5" />} {month}</Button>
                    <Button variant="ghost" size="sm" className="w-full text-xs" onClick={() => handleExport(fmt, 'all')} disabled={!!exporting}>All records</Button>
                  </div>
                ))}
              </div>
              <div className="rounded-lg bg-primary/5 border border-primary/15 p-3 text-xs text-muted-foreground flex gap-2"><Info className="h-4 w-4 text-primary shrink-0 mt-0.5" /><span>Exports include employee, department, date, check-in/out, work hours, overtime, late minutes, status, GPS location and source. Data extraction is admin-only.</span></div>
            </CardContent></Card>
            <Card className="glass"><CardHeader className="pb-3"><CardTitle className="text-base">Template</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm text-muted-foreground">Download the import template pre-filled with your employees.</p><Button variant="outline" className="w-full" onClick={handleTemplate}><FileDown className="h-4 w-4 mr-1.5" /> Download template</Button></CardContent></Card>
          </div>
        </TabsContent>

        <TabsContent value="import" className="mt-4">
          <Card className="glass"><CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><FileUp className="h-4 w-4 text-primary" /> Import Daily Attendance</CardTitle></CardHeader><CardContent className="space-y-4">
            <div onDragOver={(e) => { e.preventDefault(); setDragOver(true) }} onDragLeave={() => setDragOver(false)} onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files?.[0] ?? null) }} className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-colors ${dragOver ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}>
              <FileSpreadsheet className="h-10 w-10 text-primary/70 mb-2" /><p className="text-sm font-medium">{file ? file.name : 'Drop your Excel file here'}</p><p className="text-xs text-muted-foreground mt-0.5">.xlsx, .xls, .csv</p>
              <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => handleFile(e.target.files?.[0] ?? null)} />
              <Button variant="outline" size="sm" className="mt-3" onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4 mr-1.5" /> Choose file</Button>
            </div>
            <div className="flex items-center gap-2"><Button onClick={handleImport} disabled={!file || importing} className="flex-1">{importing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />} Import Attendance</Button><Button variant="outline" onClick={handleTemplate}><FileDown className="h-4 w-4 mr-1.5" /> Template</Button></div>
            {result && (
              <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-3">
                <div className="flex items-center gap-2 text-sm font-medium"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Import result</div>
                <div className="flex flex-wrap gap-2"><Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">Imported: {result.imported}</Badge><Badge className="bg-amber-100 text-amber-700 border-amber-200">Skipped: {result.skipped}</Badge></div>
                {result.errors.length > 0 && <div className="max-h-32 overflow-y-auto scroll-thin rounded-md bg-background p-2 text-xs">{result.errors.slice(0, 20).map((err, i) => <div key={i} className="flex items-start gap-1.5 py-0.5 text-muted-foreground"><AlertTriangle className="h-3 w-3 mt-0.5 text-amber-500 shrink-0" /> {err}</div>)}{result.errors.length > 20 && <div className="text-muted-foreground pt-1">…and {result.errors.length - 20} more</div>}</div>}
              </div>
            )}
          </CardContent></Card>
        </TabsContent>
      </Tabs>

      <Card className="glass"><CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Info className="h-4 w-4 text-primary" /> File Format Guide</CardTitle></CardHeader><CardContent>
        <p className="text-sm text-muted-foreground mb-3">Import columns: Employee ID, Name, Date (YYYY-MM-DD), Check In (HH:MM), Check Out (HH:MM), Status, Notes.</p>
        <div className="overflow-x-auto scroll-thin rounded-lg border border-border"><table className="w-full text-sm"><thead className="bg-muted/60"><tr>{['Employee ID', 'Name', 'Date', 'Check In', 'Check Out', 'Status', 'Notes'].map((h) => <th key={h} className="px-3 py-2 text-left font-medium text-muted-foreground whitespace-nowrap">{h}</th>)}</tr></thead>
          <tbody><tr className="border-t border-border"><td className="px-3 py-2 font-mono text-xs">GS-002</td><td className="px-3 py-2">Rahul Sharma</td><td className="px-3 py-2 font-mono text-xs">2024-08-04</td><td className="px-3 py-2 font-mono text-xs">09:05</td><td className="px-3 py-2 font-mono text-xs">18:10</td><td className="px-3 py-2">PRESENT</td><td className="px-3 py-2 text-muted-foreground">—</td></tr></tbody>
        </table></div>
        <p className="text-xs text-muted-foreground mt-3">Valid statuses: PRESENT, LATE, HALF_DAY, ABSENT, LEAVE, PAID_LEAVE, SICK_LEAVE, CASUAL_LEAVE, WFH, REMOTE, ONDUTY, OVERTIME. Empty status is auto-calculated.</p>
      </CardContent></Card>
    </div>
  )
}
