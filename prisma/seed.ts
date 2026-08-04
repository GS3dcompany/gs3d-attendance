import { db } from '../src/lib/db'
import { hashPassword } from '../src/lib/auth'

async function main() {
  console.log('Seeding enterprise org structure...')

  // Config singleton
  await db.attendanceConfig.upsert({
    where: { id: 'default' },
    update: {},
    create: { id: 'default' },
  })

  // Departments
  const departments = [
    { name: 'Management', code: 'MGMT' },
    { name: 'Production', code: 'PROD' },
    { name: 'Design', code: 'DSGN' },
    { name: 'Quality', code: 'QA' },
    { name: 'Sales', code: 'SALES' },
  ]
  const deptMap: Record<string, string> = {}
  for (const d of departments) {
    const row = await db.department.upsert({ where: { name: d.name }, update: {}, create: d })
    deptMap[d.name] = row.id
  }

  // Designations
  const designations = ['Manager', 'Senior Engineer', 'Engineer', 'Technician', 'Designer', 'QC Specialist']
  for (const n of designations) {
    await db.designation.upsert({ where: { name: n }, update: {}, create: { name: n } })
  }

  // Shifts
  const genShift = await db.shift.upsert({
    where: { name: 'General' },
    update: {},
    create: { name: 'General', startTime: '09:00', endTime: '18:00', graceMinutes: 10, halfDayHours: 5, overtimeAfter: 9 },
  })
  await db.shift.upsert({
    where: { name: 'Morning' },
    update: {},
    create: { name: 'Morning', startTime: '06:00', endTime: '14:00', graceMinutes: 10, halfDayHours: 4, overtimeAfter: 8 },
  })

  // Holidays (rest of current year + next year)
  const year = new Date().getFullYear()
  const holidays = [
    { name: 'New Year\'s Day', date: `${year}-01-01`, type: 'PUBLIC' },
    { name: 'Republic Day', date: `${year}-01-26`, type: 'PUBLIC' },
    { name: 'Independence Day', date: `${year}-08-15`, type: 'PUBLIC' },
    { name: 'Gandhi Jayanti', date: `${year}-10-02`, type: 'PUBLIC' },
    { name: 'Christmas', date: `${year}-12-25`, type: 'PUBLIC' },
    { name: 'Company Foundation Day', date: `${year}-11-15`, type: 'COMPANY' },
  ]
  for (const h of holidays) {
    await db.holiday.upsert({ where: { date: h.date }, update: {}, create: h })
  }

  // Admin
  const adminPass = await hashPassword('admin123')
  const admin = await db.user.upsert({
    where: { email: 'admin@gs3dprinting.com' },
    update: {},
    create: {
      name: 'Admin User',
      email: 'admin@gs3dprinting.com',
      password: adminPass,
      role: 'ADMIN',
      employeeId: 'GS-001',
      departmentId: deptMap['Management'],
      designationId: (await db.designation.findUnique({ where: { name: 'Manager' } }))!.id,
      shiftId: genShift.id,
      phone: '+91 90000 00001',
      joiningDate: `${year - 5}-04-01`,
      passwordChangedAt: new Date(),
    },
  })

  // Employees
  const employees = [
    { name: 'Rahul Sharma', email: 'rahul@gs3dprinting.com', employeeId: 'GS-002', dept: 'Production', desig: 'Engineer', phone: '+91 90000 00002' },
    { name: 'Priya Patel', email: 'priya@gs3dprinting.com', employeeId: 'GS-003', dept: 'Design', desig: 'Designer', phone: '+91 90000 00003' },
    { name: 'Amit Kumar', email: 'amit@gs3dprinting.com', employeeId: 'GS-004', dept: 'Production', desig: 'Technician', phone: '+91 90000 00004' },
    { name: 'Sneha Reddy', email: 'sneha@gs3dprinting.com', employeeId: 'GS-005', dept: 'Quality', desig: 'QC Specialist', phone: '+91 90000 00005' },
    { name: 'Vikram Singh', email: 'vikram@gs3dprinting.com', employeeId: 'GS-006', dept: 'Design', desig: 'Senior Engineer', phone: '+91 90000 00006' },
  ]
  const empPass = await hashPassword('employee123')
  for (const e of employees) {
    const desig = await db.designation.findUnique({ where: { name: e.desig } })
    await db.user.upsert({
      where: { email: e.email },
      update: {},
      create: {
        name: e.name,
        email: e.email,
        password: empPass,
        role: 'EMPLOYEE',
        employeeId: e.employeeId,
        departmentId: deptMap[e.dept],
        designationId: desig?.id,
        shiftId: genShift.id,
        phone: e.phone,
        joiningDate: `${year - 2}-06-15`,
        managerId: admin.id,
      },
    })
  }

  // Leave balances for all users for current year
  const users = await db.user.findMany({ where: { deletedAt: null } })
  for (const u of users) {
    await db.leaveBalance.upsert({
      where: { userId_year: { userId: u.id, year } },
      update: {},
      create: { userId: u.id, year, casual: 12, sick: 12, paid: 15, earned: 0 },
    })
  }

  console.log('Seed complete:')
  console.log(`  Departments: ${departments.length}, Designations: ${designations.length}, Shifts: 2`)
  console.log(`  Holidays: ${holidays.length}, Users: ${users.length}`)
  console.log(`  Admin: admin@gs3dprinting.com / admin123`)
  console.log(`  Employee: rahul@gs3dprinting.com / employee123`)
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(async () => { await db.$disconnect() })
