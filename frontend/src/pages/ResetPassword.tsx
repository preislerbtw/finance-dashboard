import { FormEvent, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AuthLayout, ErrorMessage, Field, SubmitButton } from '../components/AuthLayout'
import { api } from '../lib/api'

export default function ResetPassword() {
  const [params] = useSearchParams()
  const [senha, setSenha] = useState('')
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await api('/auth/reset-password', { method: 'POST', body: { token: params.get('token') ?? '', senha } })
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title="Nova senha" subtitle="Use pelo menos 6 caracteres">
      {done ? (
        <p className="text-sm text-neutral-700">Senha alterada!</p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Nova senha" type="password" required minLength={6} autoComplete="new-password"
            value={senha} onChange={(e) => setSenha(e.target.value)} />
          <ErrorMessage message={error} />
          <SubmitButton loading={loading}>Salvar senha</SubmitButton>
        </form>
      )}
      <Link to="/login" className="mt-4 block text-center text-sm text-orange-600 hover:underline">
        Ir para o login
      </Link>
    </AuthLayout>
  )
}