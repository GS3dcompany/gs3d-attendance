import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

// GET /api/payroll?month=YYYY-MM — list payroll records for a month
export const GET = apiHandler(async (req) => {
  await requireAdmin(req)
  const { searchParams } = new URL(req.url)
  const month = searchParams.get('month') || getMS()

  const records = await db.payrollRecord.findMany({
    where: { month },
    orderBy: { netPay: 'desc' },
    include: {
      user: {
        select: {
          name: true, email: true, role: true, employeeId: true,
          department: { select: { name: true } },
          designation: { select: { name: true } },
          salaryType: true, baseSalary: true, projectRate: true,
        },
      },
    },
  })

  const flat = records.map((r) => ({
    ...r,
    userName: r.user.name,
    userEmail: r.user.email,
    userRole: r.user.role,
    employeeId: r.user.employeeId,
    department: r.user.department?.name ?? null,
    designation: r.user.designation?.name ?? null,
    salaryType: r.user.salaryType,
    baseSalary: r.user.baseSalary,
    projectRate: r.user.projectRate,
    user: undefined,
  }))

  // Totals
  const totalNet = flat.reduce((s, r) => s + (r.netPay || 0), 0)
  const totalBase = flat.reduce((s, r) => s + (r.basePay || 0), 0)
  const totalOT = flat.reduce((s, r) => s + (r.overtimePay || 0), 0)
  const totalDeductions = flat.reduce((s, r) => s + (r.leaveDeduction || 0) + (r.absentDeduction || 0), 0)
  const totalHours = flat.reduce((s, r) => s + (r.totalHours || 0), 0)
  const totalFreelancerPay = flat.reduce((s, r) => s + (r.totalPay || 0), 0)

  return NextResponse.json({
    records: flat,
    summary: { totalNet: Math.round(totalNet * 100) / 100, totalBase: Math.round(totalBase * 100) / 100, totalOvertime: Math.round(totalOT * 100) / 100, totalDeductions: Math.round(totalDeductions * 100) / 100, totalHours: Math.round(totalHours * 100) / 100, totalFreelancerPay: Math.round(totalFreelancerPay * 100) / 100, count: flat.length },
  })
})

function getMS(d: Date = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
