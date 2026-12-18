import { NextRequest, NextResponse } from 'next/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createServerClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json().catch(() => ({}))
    const newPassword = typeof body?.new_password === 'string' ? body.new_password : ''
    if (newPassword.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 })
    }

    const adminClient = createAdminClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    const { data: student, error: studentErr } = await (adminClient as any)
      .from('students')
      .select('id, portal_user_id')
      .eq('portal_user_id', user.id)
      .maybeSingle()

    if (studentErr || !student) {
      return NextResponse.json({ error: 'Forbidden: student account not found' }, { status: 403 })
    }

    const { error: passErr } = await adminClient.auth.admin.updateUserById(user.id, {
      password: newPassword,
    })

    if (passErr) {
      return NextResponse.json({ error: passErr.message }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
