import { FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { AuthLayout, ErrorMessage, Field, SubmitButton } from '../components/AuthLayout'
import { api } from '../lib/api'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await api<{ message: string }>('/auth/forgot-password', { method: 'POST', body: { email } })
      setMessage(res.message)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title="Esqueceu a senha?" subtitle="Enviamos um link para o seu e-mail">
      {message ? (
        <p className="text-sm text-neutral-700">{message}</p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="E-mail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <ErrorMessage message={error} />
          <SubmitButton loading={loading}>Enviar link</SubmitButton>
        </form>
      )}
      <Link to="/login" className="mt-4 block text-center text-sm text-orange-600 hover:underline">
        Voltar para o login
      </Link>
    </AuthLayout>
  )
}