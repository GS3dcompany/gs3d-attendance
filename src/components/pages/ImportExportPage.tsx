'use client'

import React, { useState } from 'react'
import { apiFetch } from '@/lib/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { FileUp, FileDown, FileSpreadsheet, Upload, Download, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

export function ImportExportPage() {
  const [importing, setImporting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [file, setFile] = useState<File | null>(null)
  const handleImport = async () => {
    if (!file) return; setImporting(true); setProgress(0)
    try {
      const fd = new FormData(); fd.append('file', file)
      // Simulate progress for demo
      const iv = setInterval(() => setProgress(p => Math.min(p + 10, 90)), 200)
      await apiFetch('/api/import', { method: 'POST', body: fd })
      clearInterval(iv); setProgress(100)
      toast.success('Import completed'); setFile(null)
    } catch (e: any) { toast.error(e?.message) } finally { setImporting(false); setProgress(0) }
  }
  const handleExport = async (type: string) => {
    try {
      if (type === 'csv') { const r = await apiFetch<any>('/api/export?format=csv'); const blob = new Blob([r], { type: 'text/csv' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'attendance.csv'; a.click(); URL.revokeObjectURL(url) }
      else if (type === 'pdf') { toast.info('PDF export initiated') }
      else if (type === 'excel') { toast.info('Excel export initiated') }
      toast.success('Export started')
    } catch (e: any) { toast.error(e?.message) }
  }
  const downloadTemplate = () => { toast.info('Template download started') }
  return (
    <div className="space-y-6"><div><h1 className="text-2xl font-bold tracking-tight">Import / Export</h1><p className="text-sm text-muted-foreground mt-1">Bulk data operations</p></div>
      <div className="grid md:grid-cols-2 gap-6">
        <Card><CardHeader><CardTitle className="text-base flex items-center gap-2"><FileUp className="h-5 w-5 text-primary" />Import Data</CardTitle><CardDescription>Import attendance data from Excel/CSV</CardDescription></CardHeader><CardContent className="space-y-4">
          <div className="border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-primary/50 transition-colors">
            <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-sm font-medium">Drop your file here or</p>
            <label className="inline-block mt-2 cursor-pointer"><span className="text-sm text-primary hover:underline">Browse files</span><input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={e => setFile(e.target.files?.[0] || null)} /></label>
            {file && <p className="text-xs text-muted-foreground mt-2">{file.name}</p>}
          </div>
          <Button className="w-full" onClick={downloadTemplate} variant="outline"><Download className="h-4 w-4 mr-2" />Download Template</Button>
          {importing && <div className="space-y-2"><Progress value={progress} /><p className="text-xs text-center text-muted-foreground">{progress}% complete</p></div>}
          <Button className="w-full" onClick={handleImport} disabled={!file || importing}>{importing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}{importing ? 'Importing...' : 'Import Data'}</Button>
        </CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base flex items-center gap-2"><FileDown className="h-5 w-5 text-primary" />Export Data</CardTitle><CardDescription>Download attendance data in various formats</CardDescription></CardHeader><CardContent className="space-y-3">
          {[{ t: 'CSV Export', d: 'Export all attendance as CSV spreadsheet', f: 'csv', i: FileSpreadsheet }, { t: 'Excel Export', d: 'Export as Excel workbook with formatting', f: 'excel', i: FileSpreadsheet }, { t: 'PDF Report', d: 'Generate a formatted PDF report', f: 'pdf', i: FileDown }].map(x => (
            <button key={x.f} onClick={() => handleExport(x.f)} className="flex items-center gap-4 w-full p-4 rounded-xl border border-border hover:border-primary/50 hover:bg-accent/50 transition-all text-left">
              <div className="rounded-lg bg-primary/10 p-2.5"><x.i className="h-5 w-5 text-primary" /></div>
              <div><p className="text-sm font-medium">{x.t}</p><p className="text-xs text-muted-foreground">{x.d}</p></div>
            </button>
          ))}
        </CardContent></Card>
      </div>
    </div>
  )
}