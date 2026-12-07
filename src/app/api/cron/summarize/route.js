import { NextResponse } from 'next/server'
import { summarize } from '@/src/server/summary.mjs'
import { firestore, serviceAccount } from '@/src/server/google.mjs'

// Vercel Cron calls this daily (see vercel.json) with `Authorization: Bearer $CRON_SECRET`.
export async function GET(request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  try {
    return NextResponse.json(await summarize(firestore(serviceAccount())))
  } catch (err) {
    console.error('summary failed:', err?.message)
    return NextResponse.json({ error: 'Summary failed' }, { status: 500 })
  }
}
