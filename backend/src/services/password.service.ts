import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { env } from '../config/env'
import { AppError } from '../errors'
import { Repositories } from '../repositories/interfaces'
import { User } from '../types'
import { escapeHtml, sendEmail } from './email.service'

// inclui o hash da senha atual: trocou a senha, o link antigo morre
const chave = (user: User) => env.jwtSecret + user.senhaHash
const INVALIDO = 'Link inválido ou expirado. Peça um novo.'

export class PasswordService {
  constructor(private repos: Repositories) {}

  async solicitar(email: string) {
    const user = await this.repos.users.findByEmail(email)
    if (!user) {
        throw new AppError(400, INVALIDO)
    }
    const token = jwt.sign({ sub: user.id }, chave(user), { expiresIn: '30m' })
    const link = `${env.appUrl}/redefinir-senha?token=${token}`
    try {
      await sendEmail(
        user.email,
        'Redefinir sua senha',
        `<p>Olá, ${escapeHtml(user.nome)}!</p>
         <p><a href="${link}">Clique aqui para criar uma nova senha</a>. O link vale por 30 minutos.</p>
         <p>Se não foi você, ignore este e-mail.</p>`,
      )
    } catch (err) {
      console.error('Falha ao enviar e-mail de recuperação:', err)
    }
  }

  async redefinir(token: string, senha: string) {
    const payload = jwt.decode(token)
    const id = typeof payload === 'object' ? payload?.sub : undefined
    const user = id ? await this.repos.users.findById(id).catch(() => null) : null
    if (!user) throw new AppError(400, INVALIDO)
    try {
      jwt.verify(token, chave(user))
    } catch {
      throw new AppError(400, INVALIDO)
    }
    await this.repos.users.updatePassword(user.id, await bcrypt.hash(senha, 10))
  }
}