import { Repositories } from "../repositories/interfaces";
import { escapeHtml, sendEmail } from "./email.service";
import { TransactionService } from "./transaction.service";

const brl = (c: number) =>
  (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const hojeEmFortaleza = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza" }).format(
    new Date(),
  );

export class ReportService {
  constructor(private repos: Repositories) {}

  // forcar = true ignora a checagem de último dia (para testar)
  async enviarMensal(forcar = false) {
    const hoje = hojeEmFortaleza();
    const amanha = new Date(Date.parse(hoje) + 86_400_000);
    if (!forcar && amanha.getUTCDate() !== 1)
      return { pulado: true, enviados: 0, falhas: 0 };

    const month = hoje.slice(0, 7);
    const transactions = new TransactionService(this.repos);
    let enviados = 0;
    let falhas = 0;

    for (const user of await this.repos.users.findAll()) {
      try {
        const r = await transactions.summary(user.id, month);
        if (!r.totalReceitasCentavos && !r.totalDespesasCentavos) continue;
        const linhas = r.despesasPorCategoria
          .map(
            (c) =>
              `<tr><td>${escapeHtml(c.nome)}</td><td align="right">${brl(c.total)}</td></tr>`,
          )
          .join("");
        await sendEmail(
          user.email,
          `Seu relatório de ${month.slice(5)}/${month.slice(0, 4)}`,
          `<h2>Olá, ${escapeHtml(user.nome)}!</h2>
           <p>Receitas: <b>${brl(r.totalReceitasCentavos)}</b><br>
           Despesas: <b>${brl(r.totalDespesasCentavos)}</b><br>
           Saldo: <b>${brl(r.saldoCentavos)}</b></p>
           <h3>Despesas por categoria</h3>
           <table cellpadding="6">${linhas}</table>`,
          forcar ? undefined : `relatorio-${user.id}-${month}`,
        );
        enviados++;
      } catch (err) {
        falhas++;
        console.error(`Relatório não enviado (usuário ${user.id}):`, err);
      }
      await new Promise((ok) => setTimeout(ok, 600));
    }
    return { pulado: false, enviados, falhas };
  }
}
