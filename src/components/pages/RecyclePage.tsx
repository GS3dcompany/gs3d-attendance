'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { apiFetch } from '@/lib/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { RotateCcw, RefreshCw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { relT } from './shared'

export function RecyclePage() {
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => { setLoading(true); try { const r = await apiFetch<any>('/api/recycle'); setItems(r.items || []) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  const restore = async (id: string) => { try { await apiFetch(`/api/recycle/${id}`, { method: 'POST' }); toast.success('Restored'); load() } catch (e: any) { toast.error(e?.message) } }
  const permDel = async (id: string) => { try { await apiFetch(`/api/recycle/${id}`, { method: 'DELETE' }); toast.success('Permanently deleted'); load() } catch (e: any) { toast.error(e?.message) } }
  return (
    <div className="space-y-4"><div><h1 className="text-2xl font-bold tracking-tight">Recycle Bin</h1><p className="text-sm text-muted-foreground mt-0.5">{items.length} deleted items</p></div>
      <Card><CardContent className="p-0">
        {loading ? <div className="p-4 space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div> : items.length === 0 ? <div className="flex flex-col items-center py-12 text-muted-foreground"><RotateCcw className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">Recycle bin is empty</p></div> : (
          <Table><TableHeader><TableRow><TableHead className="text-xs">Name</TableHead><TableHead className="text-xs">Type</TableHead><TableHead className="text-xs">Deleted</TableHead><TableHead className="text-xs w-28">Actions</TableHead></TableRow></TableHeader><TableBody>{items.map((item: any) => <TableRow key={item.id}><TableCell className="font-medium text-sm">{item.name}</TableCell><TableCell className="text-sm text-muted-foreground">{item.type || 'Member'}</TableCell><TableCell className="text-sm text-muted-foreground">{item.deletedAt ? relT(item.deletedAt) : ''}</TableCell><TableCell><div className="flex gap-1"><Button size="sm" variant="outline" className="h-7" onClick={() => restore(item.id)}><RefreshCw className="h-3 w-3 mr-1" />Restore</Button><Button size="sm" variant="outline" className="h-7 text-destructive" onClick={() => permDel(item.id)}><Trash2 className="h-3 w-3 mr-1" />Delete</Button></div></TableCell></TableRow>)}</TableBody></Table>)}
      </CardContent></Card>
    </div>
  )
}
