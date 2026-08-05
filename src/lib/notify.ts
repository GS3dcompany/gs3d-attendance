import { db } from './db'

export async function notify(
  userId: string,
  title: string,
  body: string | null,
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ATTENDANCE' | 'LEAVE' = 'INFO'
) {
  try {
    await db.notification.create({ data: { userId, title, body, type } })
  } catch (e) {
    console.error('notify failed:', e)
  }
}
