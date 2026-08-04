import { db } from '../src/lib/db'
import { hashPassword } from '../src/lib/auth'

async function main() {
  console.log('Seeding GS3D Printing attendance system...')

  // Admin
  const admin = await db.user.upsert({
    where: { email: 'admin@gs3dprinting.com' },
    update: {},
    create: {
      name: 'Admin User',
      email: 'admin@gs3dprinting.com',
      password: await hashPassword('admin123'),
      role: 'ADMIN',
      employeeId: 'GS-001',
      department: 'Management',
    },
  })

  // Demo employees
  const employees = [
    { name: 'Rahul Sharma', email: 'rahul@gs3dprinting.com', employeeId: 'GS-002', department: 'Production' },
    { name: 'Priya Patel', email: 'priya@gs3dprinting.com', employeeId: 'GS-003', department: 'Design' },
    { name: 'Amit Kumar', email: 'amit@gs3dprinting.com', employeeId: 'GS-004', department: 'Production' },
    { name: 'Sneha Reddy', email: 'sneha@gs3dprinting.com', employeeId: 'GS-005', department: 'Quality' },
  ]

  for (const e of employees) {
    await db.user.upsert({
      where: { email: e.email },
      update: {},
      create: {
        ...e,
        password: await hashPassword('employee123'),
        role: 'EMPLOYEE',
      },
    })
  }

  console.log('Seeded admin:', admin.email, '(password: admin123)')
  console.log('Seeded 4 demo employees (password: employee123)')
  console.log('Done.')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })
