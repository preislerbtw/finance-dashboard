import { env } from '../config/env'

export async function sendEmail(para: string, assunto: string, html: string, chaveUnica?: string) {
  if (!env.resendApiKey) throw new Error('RESEND_API_KEY não configurada')
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.resendApiKey}`,
      'Content-Type': 'application/json',
      ...(chaveUnica ? { 'Idempotency-Key': chaveUnica } : {}),
    },
    body: JSON.stringify({ from: env.emailFrom, to: [para], subject: assunto, html }),
  })
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`)
}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)