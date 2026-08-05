import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { audit, clientIp } from '@/lib/audit'
import { getConfig } from '@/lib/config'

// POST /api/payroll/generate — generate payroll for all active members for a given month
export const POST = apiHandler(async (req) => {
  const session = await requireAdmin(req)
  const body = await req.json().catch(() => ({}))
  const month = body.month // "YYYY-MM"

  if (!month || !/^\d{4}-\d{2}$/.test(month)) throw new HttpError(400, 'Valid month (YYYY-MM) is required')

  const [yearStr, monthStr] = month.split('-').map(Number)
  const year = yearStr
  const monthIndex = monthStr - 1 // 0-based

  // Get config for working days
  const cfg = await getConfig()
  const workWeekDays = (cfg.workWeek || '1,2,3,4,5').split(',').map(Number)

  // Calculate working days, holidays for the month
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  let workingDays = 0
  const holidayDates: Set<string> = new Set()

  // Get holidays for this month
  const holidays = await db.holiday.findMany({
    where: { date: { startsWith: month } },
    select: { date: true },
  })
  holidays.forEach((h) => holidayDates.add(h.date))

  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, monthIndex, d)
    const dow = date.getDay()
    const dateStr = `${year}-${String(monthStr).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    if (workWeekDays.includes(dow) && !holidayDates.has(dateStr)) {
      workingDays++
    }
  }

  const holidayCount = holidays.length

  // Get all active, non-deleted users
  const users = await db.user.findMany({
    where: { deletedAt: null, active: true },
    select: {
      id: true, name: true, email: true, role: true, employeeId: true,
      salaryType: true, baseSalary: true, projectRate: true,
      department: { select: { name: true } },
    },
  })

  const results: any[] = []
  const fullDayHours = cfg.fullDayHours || 8

  for (const user of users) {
    if (user.salaryType === 'PROJECT') {
      // Project-based: use projectRate as flat pay
      const pr = (user as any).projectRate || 0
      if (pr <= 0) continue
      await db.payrollRecord.upsert({
        where: { userId_month: { userId: user.id, month } },
        create: {
          userId: user.id, month,
          workingDays, presentDays, absentDays: 0, leaveDays, holidayDays: holidayCount,
          totalWorkHours, overtimeHours: totalOvertimeHours, lateCount,
          basePay: pr, leaveDeduction: 0, absentDeduction: 0, overtimePay: 0, bonus: 0, netPay: pr,
          hourlyRate: 0, totalHours: totalWorkHours, totalPay: pr,
        },
        update: {
          workingDays, presentDays, absentDays: 0, leaveDays, holidayDays: holidayCount,
          totalWorkHours, overtimeHours: totalOvertimeHours, lateCount,
          basePay: pr, leaveDeduction: 0, absentDeduction: 0, overtimePay: 0, netPay: pr,
          totalHours: totalWorkHours, totalPay: pr,
          status: 'DRAFT', paidAt: null,
        },
      })
      results.push({ userId: user.id, name: user.name, role: user.role, totalPay: pr })
      continue
    }
    if (!user.baseSalary || user.baseSalary <= 0) continue // skip members with no salary set

    // Get attendance records for this month
    const records = await db.attendance.findMany({
      where: {
        userId: user.id,
        date: { startsWith: month },
        deletedAt: null,
      },
      select: {
        date: true,
        status: true,
        workHours: true,
        overtimeHours: true,
        lateMinutes: true,
      },
    })

    // Get approved leave requests for this month
    const leaves = await db.leaveRequest.findMany({
      where: {
        userId: user.id,
        status: 'APPROVED',
        fromDate: { lte: `${year}-${String(monthStr).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}` },
        toDate: { gte: `${year}-${String(monthStr).padStart(2, '0')}-01` },
      },
      select: { fromDate: true, toDate: true, type: true },
    })

    // Calculate leave days that fall within working days
    let leaveDays = 0
    for (const lv of leaves) {
      const start = new Date(lv.fromDate) > new Date(year, monthIndex, 1)
        ? new Date(lv.fromDate) : new Date(year, monthIndex, 1)
      const end = new Date(lv.toDate) < new Date(year, monthIndex + 1, 0)
        ? new Date(lv.toDate) : new Date(year, monthIndex + 1, 0)
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const dow = d.getDay()
        const dateStr = d.toISOString().slice(0, 10)
        if (workWeekDays.includes(dow) && !holidayDates.has(dateStr)) {
          leaveDays++
        }
      }
    }

    // Attendance stats
    let presentDays = 0
    let totalWorkHours = 0
    let totalOvertimeHours = 0
    let lateCount = 0

    for (const rec of records) {
      if (rec.status === 'PRESENT' || rec.status === 'HALF_DAY' || rec.status === 'WFH') {
        presentDays++
      }
      totalWorkHours += rec.workHours || 0
      totalOvertimeHours += rec.overtimeHours || 0
      if (rec.lateMinutes && rec.lateMinutes > (cfg.lateThresholdMin || 0)) {
        lateCount++
      }
    }

    const absentDays = Math.max(0, workingDays - presentDays - leaveDays - holidayCount)

    if (user.role === 'FREELANCER' || user.salaryType === 'HOURLY') {
      // Freelancer: total hours × hourly rate
      const hourlyRate = user.baseSalary
      const totalPay = Math.round(totalWorkHours * hourlyRate * 100) / 100
      await db.payrollRecord.upsert({
        where: { userId_month: { userId: user.id, month } },
        create: {
          userId: user.id, month,
          workingDays, presentDays, absentDays, leaveDays, holidayDays: holidayCount,
          totalWorkHours, overtimeHours: totalOvertimeHours, lateCount,
          basePay: 0, leaveDeduction: 0, absentDeduction: 0, overtimePay: 0, bonus: 0, netPay: totalPay,
          hourlyRate, totalHours: totalWorkHours, totalPay,
        },
        update: {
          workingDays, presentDays, absentDays, leaveDays, holidayDays: holidayCount,
          totalWorkHours, overtimeHours: totalOvertimeHours, lateCount,
          basePay: 0, leaveDeduction: 0, absentDeduction: 0, overtimePay: 0, bonus: 0, netPay: totalPay,
          hourlyRate, totalHours: totalWorkHours, totalPay,
          status: 'DRAFT', paidAt: null,
        },
      })
      results.push({ userId: user.id, name: user.name, role: user.role, totalPay, totalHours: totalWorkHours })
    } else {
      // Employee: base salary with deductions
      const basePay = user.baseSalary
      const dailyRate = workingDays > 0 ? basePay / workingDays : 0
      const leaveDeduction = Math.round(leaveDays * dailyRate * 100) / 100
      const absentDeduction = Math.round(absentDays * dailyRate * 100) / 100
      const hourlyRateFromSalary = fullDayHours > 0 ? dailyRate / fullDayHours : 0
      const overtimePay = Math.round(totalOvertimeHours * hourlyRateFromSalary * 100) / 100
      const netPay = Math.round(Math.max(0, basePay - leaveDeduction - absentDeduction + overtimePay) * 100) / 100

      await db.payrollRecord.upsert({
        where: { userId_month: { userId: user.id, month } },
        create: {
          userId: user.id, month,
          workingDays, presentDays, absentDays, leaveDays, holidayDays: holidayCount,
          totalWorkHours, overtimeHours: totalOvertimeHours, lateCount,
          basePay, leaveDeduction, absentDeduction, overtimePay, netPay,
          hourlyRate: 0, totalHours: 0, totalPay: 0,
        },
        update: {
          workingDays, presentDays, absentDays, leaveDays, holidayDays: holidayCount,
          totalWorkHours, overtimeHours: totalOvertimeHours, lateCount,
          basePay, leaveDeduction, absentDeduction, overtimePay, netPay,
          status: 'DRAFT', paidAt: null,
        },
      })
      results.push({ userId: user.id, name: user.name, role: user.role, netPay })
    }
  }

  await audit('PAYROLL_GENERATE', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, `${month} — ${results.length} records`, 'PAYROLL')
  return NextResponse.json({ generated: results.length, records: results })
})
