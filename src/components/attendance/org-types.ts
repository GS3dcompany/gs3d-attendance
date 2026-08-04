export interface Department { id: string; name: string; code: string | null; active: boolean; _count?: { members: number } }
export interface Designation { id: string; name: string; _count?: { members: number } }
export interface Holiday { id: string; name: string; date: string; type: string }
export interface Shift { id: string; name: string; startTime: string; endTime: string; graceMinutes: number; halfDayHours: number; overtimeAfter: number; _count?: { members: number } }
export interface Member {
  id: string; name: string; email: string; role: string; employeeId: string | null;
  phone: string | null; active: boolean; joiningDate: string | null; emergencyContact: string | null;
  managerId: string | null; departmentId: string | null; designationId: string | null; shiftId: string | null;
  department: { name: string } | null; designation: { name: string } | null; shift: { name: string } | null;
  createdAt: string;
}
