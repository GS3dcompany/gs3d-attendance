'use client'

import { useState } from 'react'
import { useAuth } from './auth-context'
import { Logo } from './logo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { LogIn, Loader2, Eye, EyeOff, ShieldCheck, User } from 'lucide-react'

export function LoginView() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await login(email, password)
    } catch (err: any) {
      setError(err?.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  const quickFill = (role: 'admin' | 'employee') => {
    if (role === 'admin') {
      setEmail('admin@gs3dprinting.com')
      setPassword('admin123')
    } else {
      setEmail('rahul@gs3dprinting.com')
      setPassword('employee123')
    }
  }

  return (
    <div className="brand-gradient min-h-screen flex flex-col">
      <main className="flex-1 flex items-center justify-center p-4 py-10">
        <div className="w-full max-w-md">
          <div className="flex flex-col items-center mb-6">
            <div className="rounded-2xl bg-white p-3 shadow-lg ring-1 ring-border">
              <Logo height={64} />
            </div>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground">
              GS3D Printing
            </h1>
            <p className="text-sm text-muted-foreground">Attendance Management System</p>
          </div>

          <Card className="shadow-xl border-border/70">
            <CardHeader className="space-y-1 pb-4">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <LogIn className="h-5 w-5 text-primary" /> Sign in
              </h2>
              <p className="text-sm text-muted-foreground">
                Enter your credentials to access your attendance dashboard.
              </p>
            </CardHeader>
            <CardContent>
              <form onSubmit={submit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="username"
                    placeholder="you@gs3dprinting.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={show ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      disabled={loading}
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShow((s) => !s)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1"
                      tabIndex={-1}
                      aria-label={show ? 'Hide password' : 'Show password'}
                    >
                      {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-3 py-2 text-sm text-destructive">
                    {error}
                  </div>
                )}

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <LogIn className="h-4 w-4 mr-2" />}
                  Sign in
                </Button>
              </form>

              <div className="mt-5 pt-4 border-t border-border">
                <p className="text-xs font-medium text-muted-foreground mb-2">Quick demo login</p>
                <div className="grid grid-cols-2 gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => quickFill('admin')}>
                    <ShieldCheck className="h-3.5 w-3.5 mr-1.5 text-primary" /> Admin
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => quickFill('employee')}>
                    <User className="h-3.5 w-3.5 mr-1.5 text-primary" /> Employee
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            © {new Date().getFullYear()} GS3D Printing. All rights reserved.
          </p>
        </div>
      </main>
    </div>
  )
}
