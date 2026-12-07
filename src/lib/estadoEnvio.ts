import "server-only";
import { clienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { ehSinalDoNext, registrarFalha } from "@/lib/registro";
import { envioVazio, type EstadoEnvio, type ResumoDoTime } from "@/lib/envio";
import { inicioDoDiaSP } from "@/lib/motor";
import { acessoAtual, permissoesAtuais } from "@/lib/acesso";
import { podeVer } from "@/lib/permissoes";
import {
  contaEnvia,
  limiteAtingido,
  situacaoDaConta,
  type ContaDeEnvio,
} from "@/lib/contasEnvio";

/**
 * A conta de envio DE QUEM ESTÁ OLHANDO, e quantos e-mails ela já mandou hoje.
 * Alimenta o chip do cabeçalho, o contador da barra lateral e as faixas
 * globais.
 *
 * Até a ADM-44 isto lia a primeira linha de `contas_envio` e chamava de "a
 * conta do sistema". Com um Gmail por comercial, essa leitura mostraria ao
 * João o contador do Felipe, e o "Gmail desconectado" de um apareceria para
 * todos. Agora a conta é a da pessoa, achada pelo dono.
 *
 * O Super Admin recebe, além da dele, o resumo de todas as contas: é ele
 * quem cuida do time, e é no resumo que ele vê alguém parado sem perceber.
 */
export async function estadoDeEnvio(): Promise<EstadoEnvio> {
  if (!supabaseConfigurado()) return envioVazio("sem_supabase");

  try {
    const [acesso, permissoes] = await Promise.all([
      acessoAtual(),
      permissoesAtuais(),
    ]);

    // Envio é assunto de quem alcança Sequências. Para o resto, o chip e as
    // faixas somem: a área some do menu, e o aviso dela não pode ficar.
    if (!podeVer(permissoes, "sequencias")) return envioVazio("sem_acesso");

    const meuUserId = acesso.situacao === "ok" ? acesso.membro.userId : null;
    if (!meuUserId) return envioVazio("sem_conta");

    const supabase = await clienteServidor();

    // "Hoje" é o dia de São Paulo. O servidor roda em UTC, então sem isso o
    // contador virava às 21h.
    const inicioDoDia = inicioDoDiaSP();

    /*
      Uma consulta não depende da outra: juntas, custam uma ida ao banco.

      As contas vêm TODAS, não só a minha: a policy já deixa qualquer membro
      ler `contas_envio`, e o Super Admin precisa do resumo do time. São três
      linhas, não vale uma segunda consulta.

      Os envios do dia vêm agrupados por conta na memória, porque o
      PostgREST não faz `group by` e a tabela do dia é pequena (no máximo 40
      por conta).
    */
    const [
      { data: contas, error: erroContas },
      { data: envios, error: erroEnvios },
    ] = await Promise.all([
      supabase
        .from("contas_envio")
        .select(
          "id, email, nome_remetente, assinatura, ativa, limite_diario, vault_secret_id, envios_pausados_em, user_id",
        )
        .order("criado_em", { ascending: true }),
      supabase
        .from("envios")
        .select("conta_envio_id")
        .eq("status", "enviado")
        .gte("enviado_em", inicioDoDia.toISOString()),
    ]);

    if (erroContas) {
      registrarFalha("contas_envio.select", erroContas);
      return envioVazio("erro");
    }
    if (erroEnvios) {
      registrarFalha("envios.select (do dia)", erroEnvios);
      return envioVazio("erro");
    }

    const enviadosPorConta = new Map<string, number>();
    for (const envio of envios ?? []) {
      const chave = envio.conta_envio_id;
      if (!chave) continue;
      enviadosPorConta.set(chave, (enviadosPorConta.get(chave) ?? 0) + 1);
    }

    const todas = (contas ?? []) as ContaDeEnvio[];
    const minha = todas.find((c) => c.user_id === meuUserId) ?? null;
    const time = permissoes.superAdmin
      ? resumirTime(todas, enviadosPorConta)
      : null;

    // Tabela sem a minha linha é um estado legítimo: ainda não conectei.
    if (!minha) return { ...envioVazio("sem_conta"), time };

    const enviadosHoje = enviadosPorConta.get(minha.id) ?? 0;
    const limiteDiario = minha.limite_diario ?? 0;
    const situacao = situacaoDaConta(minha);

    return {
      situacao:
        situacao === "desconectada"
          ? "desconectado"
          : situacao === "desativada"
            ? "desativado"
            : "conectado",
      contaId: minha.id,
      emailRemetente: minha.email,
      nomeRemetente: minha.nome_remetente,
      enviadosHoje,
      limiteDiario,
      limiteAtingido: limiteAtingido(enviadosHoje, limiteDiario),
      pausado: situacao === "pausada",
      time,
    };
  } catch (erro) {
    if (ehSinalDoNext(erro)) throw erro;
    registrarFalha("estadoDeEnvio", erro);
    return envioVazio("erro");
  }
}

/** O panorama do Super Admin: quantas contas enviam, e quanto já saiu hoje. */
function resumirTime(
  contas: ContaDeEnvio[],
  enviadosPorConta: Map<string, number>,
): ResumoDoTime {
  let conectadas = 0;
  let desconectadas = 0;
  let enviadosHoje = 0;
  let limiteTotal = 0;

  for (const conta of contas) {
    enviadosHoje += enviadosPorConta.get(conta.id) ?? 0;

    if (contaEnvia(conta)) {
      conectadas++;
      limiteTotal += conta.limite_diario ?? 0;
      continue;
    }
    // Conta desativada é escolha de alguém; sem token é problema a resolver.
    if (conta.ativa && !conta.vault_secret_id) desconectadas++;
  }

  return {
    contas: contas.length,
    conectadas,
    desconectadas,
    enviadosHoje,
    limiteTotal,
  };
}
