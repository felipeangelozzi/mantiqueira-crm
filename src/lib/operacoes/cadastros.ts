import "server-only";
import { registrarFalha } from "@/lib/registro";
import { mensagemDoBanco } from "@/lib/erroBanco";
import {
  dadosDaEmpresa,
  dadosDoContato,
  instagramValido,
  normalizarEmail,
  whatsappValido,
  type ContatoDigitado,
  type EmpresaDigitada,
} from "@/lib/cadastros";
import {
  BUCKET_LOGOS,
  caminhoDoLogo,
  problemaDoLogo,
  problemaNaEstrutura,
  tipoPelosBytes,
} from "@/lib/empresaLogo";
import {
  ESTAGIO_EMPRESA,
  ORIGEM_CONSENTIMENTO,
  PAPEL_CONTATO,
  QUALIDADE_EMAIL,
  SEGMENTO_EMPRESA,
} from "@/lib/rotulos";
import { cnpjValido, emailValido, telefoneValido } from "@/lib/validadores";
import { abrir, type FonteDoCliente, type ResultadoOperacao } from "./comum";

/**
 * Escrita de empresa e de contato.
 *
 * Saiu de `src/app/(app)/contatos/acoes.ts` na etapa 3 do ADM-52, sem mudar
 * nada do que a tela fazia. A validação pura continua em
 * `src/lib/cadastros.ts`; aqui fica o que fala com o banco.
 */

export interface ResultadoDeCadastro extends ResultadoOperacao {
  /** Nome do registro, para o formulário e o MCP mostrarem quem foi criado. */
  nome?: string;
  /** Empresa do contato, para a casca saber qual detalhe revalidar. */
  empresaId?: string | null;
}

/* -------------------------------------------------------------- Contato */

/**
 * O que dá para conferir antes de ir ao banco. As travas de verdade são do
 * banco; isto evita a ida à toa e dá a mensagem na hora.
 */
export function conferirContato(dados: ContatoDigitado): string | null {
  if (!dados.nome.trim()) return "Escreva o nome do contato.";
  if (!(dados.papel in PAPEL_CONTATO)) return "Escolha o papel do contato.";
  if (!(dados.origem in ORIGEM_CONSENTIMENTO)) {
    return "Escolha a origem do consentimento.";
  }
  if (!(dados.qualidade in QUALIDADE_EMAIL)) {
    return "Escolha a qualidade do e-mail.";
  }

  const email = normalizarEmail(dados.email);
  if (email && !emailValido(email)) {
    return "E-mail inválido. Confira se falta o domínio.";
  }
  if (dados.telefone.trim() && !telefoneValido(dados.telefone)) {
    return "Telefone inválido. Use DDD mais o número.";
  }
  return null;
}

export async function criarContato(
  dados: ContatoDigitado,
  fonte?: FonteDoCliente,
): Promise<ResultadoDeCadastro> {
  const problema = conferirContato(dados);
  if (problema) return { erro: problema };

  const { supabase } = await abrir(fonte);
  const linha = dadosDoContato(dados);

  const { data, error } = await supabase
    .from("contatos")
    .insert(linha)
    .select("id, nome, sobrenome, email")
    .single();

  if (error || !data) {
    registrarFalha("contatos.insert", error);
    return { erro: mensagemDoBanco(error, "Não foi possível criar o contato.") };
  }

  return {
    ok: true,
    id: data.id,
    empresaId: linha.empresa_id,
    nome: nomeDoContato(data),
  };
}

export async function salvarContato(
  id: string,
  dados: ContatoDigitado,
  fonte?: FonteDoCliente,
): Promise<ResultadoDeCadastro> {
  const problema = conferirContato(dados);
  if (problema) return { erro: problema };

  const { supabase } = await abrir(fonte);
  const linha = dadosDoContato(dados);

  const { data, error } = await supabase
    .from("contatos")
    .update(linha)
    .eq("id", id)
    .select("id");

  if (error) {
    registrarFalha("contatos.update", error);
    return { erro: mensagemDoBanco(error, "Não foi possível salvar o contato.") };
  }
  if (!data?.length) {
    return { erro: "O contato não foi encontrado, ou você não pode editá-lo." };
  }

  return { ok: true, id, empresaId: linha.empresa_id };
}

export function nomeDoContato(contato: {
  nome?: string | null;
  sobrenome?: string | null;
  email?: string | null;
}): string {
  return (
    [contato.nome, contato.sobrenome].filter(Boolean).join(" ").trim() ||
    contato.email ||
    "Sem nome"
  );
}

/**
 * O e-mail está na lista de descadastro?
 *
 * A lista é global e vale para qualquer sequência (BIBLIA.md, seção 3). Quem
 * pediu para sair não volta como contato novo pela porta dos fundos.
 *
 * PERGUNTA PELA FUNÇÃO DO BANCO, não pela tabela. Desde a ADM-64 a tabela
 * `descadastros` tem área própria, e ler direto daqui devolveria "não está
 * descadastrado" para quem não tem essa área — justamente o contrário do que
 * esta função existe para garantir. `esta_descadastrado()` é security
 * definer: responde certo para qualquer membro, e devolve só sim ou não.
 */
export async function emailDescadastrado(
  email: string,
  fonte?: FonteDoCliente,
): Promise<boolean> {
  const procurado = normalizarEmail(email);
  if (!procurado) return false;

  const { supabase } = await abrir(fonte);
  const { data, error } = await supabase.rpc("esta_descadastrado", {
    p_email: procurado,
  });

  if (error) {
    registrarFalha("esta_descadastrado", error);
    /*
      Sem conseguir conferir, NÃO afirmamos que está liberado.

      Até a ADM-64 este caminho devolvia `false`, que quer dizer "pode
      cadastrar" — o contrário do que o comentário dizia. Errar para o lado
      de recusar custa um cadastro adiado; errar para o outro lado põe de
      volta alguém que pediu para sair, e isso é regra inviolável.
    */
    return true;
  }
  return data === true;
}

/* -------------------------------------------------------------- Empresa */

export function conferirEmpresa(dados: EmpresaDigitada): string | null {
  if (!dados.nome.trim()) return "Escreva o nome da empresa.";
  if (dados.cnpj.trim() && !cnpjValido(dados.cnpj)) {
    return "CNPJ inválido. Confira os números.";
  }
  if (dados.segmento && !(dados.segmento in SEGMENTO_EMPRESA)) {
    return "Escolha um segmento válido.";
  }
  if (dados.estagio && !(dados.estagio in ESTAGIO_EMPRESA)) {
    return "Escolha um estágio válido.";
  }
  if (dados.uf.trim() && dados.uf.trim().length !== 2) {
    return "A UF tem duas letras.";
  }
  if (dados.instagram !== undefined && !instagramValido(dados.instagram)) {
    return "Instagram inválido. Use @perfil ou o link do perfil.";
  }
  if (dados.whatsapp !== undefined && !whatsappValido(dados.whatsapp)) {
    return "WhatsApp inválido. Use DDD e número, como (12) 99123-4567.";
  }
  if (
    dados.score != null &&
    (!Number.isFinite(dados.score) ||
      dados.score < 0 ||
      dados.score > 100)
  ) {
    return "O score vai de 0 a 100.";
  }
  return null;
}

export async function criarEmpresa(
  dados: EmpresaDigitada,
  fonte?: FonteDoCliente,
): Promise<ResultadoDeCadastro> {
  const problema = conferirEmpresa(dados);
  if (problema) return { erro: problema };

  const { supabase } = await abrir(fonte);
  const linha = dadosDaEmpresa(dados);

  const { data, error } = await supabase
    .from("empresas")
    .insert(linha)
    .select("id, nome")
    .single();

  if (error || !data) {
    registrarFalha("empresas.insert", error);
    return { erro: mensagemDoBanco(error, "Não foi possível criar a empresa.") };
  }

  return { ok: true, id: data.id, nome: data.nome };
}

export async function salvarEmpresa(
  id: string,
  dados: EmpresaDigitada,
  fonte?: FonteDoCliente,
): Promise<ResultadoDeCadastro> {
  const problema = conferirEmpresa(dados);
  if (problema) return { erro: problema };

  const { supabase } = await abrir(fonte);

  const { data, error } = await supabase
    .from("empresas")
    .update(dadosDaEmpresa(dados))
    .eq("id", id)
    .select("id, nome");

  if (error) {
    registrarFalha("empresas.update", error);
    return { erro: mensagemDoBanco(error, "Não foi possível salvar a empresa.") };
  }
  if (!data?.length) {
    return { erro: "A empresa não foi encontrada, ou você não pode editá-la." };
  }

  return { ok: true, id, nome: data[0].nome };
}

/* ----------------------------------------------------------- Logo */

export interface ResultadoDeLogo extends ResultadoOperacao {
  /** Caminho novo no bucket, quando a operação gravou um arquivo. */
  logoPath?: string | null;
}

/** A imagem, no formato que serve ao `File` da tela e ao download do MCP. */
export interface LogoParaGravar {
  tipo: string;
  tamanho: number;
  conteudo: Blob;
}

/**
 * Troca o logo da empresa: sobe o arquivo novo, grava o caminho e só então
 * apaga o antigo.
 *
 * Essa ordem é de propósito. Apagar primeiro deixaria a empresa sem logo se
 * o envio falhasse no meio; do jeito que está, o pior caso é um arquivo
 * velho sobrando no bucket, que não aparece em lugar nenhum.
 */
export async function definirLogoDaEmpresa(
  empresaId: string,
  arquivo: LogoParaGravar,
  fonte?: FonteDoCliente,
): Promise<ResultadoDeLogo> {
  const problema = problemaDoLogo(arquivo.tipo, arquivo.tamanho);
  if (problema) return { erro: problema };

  // Daqui para baixo quem manda são os bytes. O tipo que chegou é palpite,
  // venha do `File.type` do navegador ou do `logoTipo` do MCP, e um arquivo
  // que abre como imagem e não é imagem iria parar num bucket público.
  const bytes = new Uint8Array(await arquivo.conteudo.arrayBuffer());

  const tipo = tipoPelosBytes(bytes);
  if (!tipo) return { erro: "O logo precisa ser PNG, JPG ou WEBP." };

  const quebrada = problemaNaEstrutura(bytes, tipo);
  if (quebrada) return { erro: quebrada };

  const { supabase } = await abrir(fonte);

  const anterior = await logoAtual(supabase, empresaId);
  if (anterior.erro) return anterior;

  const caminho = caminhoDoLogo(empresaId, tipo);

  const { error: erroEnvio } = await supabase.storage
    .from(BUCKET_LOGOS)
    .upload(caminho, arquivo.conteudo, {
      contentType: tipo,
      upsert: false,
    });

  if (erroEnvio) {
    registrarFalha("storage.upload (logo)", erroEnvio);
    return { erro: "Não foi possível enviar o logo. Tente de novo em instantes." };
  }

  const { data, error } = await supabase
    .from("empresas")
    .update({ logo_path: caminho })
    .eq("id", empresaId)
    .select("id");

  if (error || !data?.length) {
    // Sem a linha o arquivo fica órfão no bucket: tira ele de lá.
    await supabase.storage.from(BUCKET_LOGOS).remove([caminho]);
    if (error) registrarFalha("empresas.update (logo)", error);
    return {
      erro: error
        ? mensagemDoBanco(error, "Não foi possível salvar o logo.")
        : "A empresa não foi encontrada, ou você não pode editá-la.",
    };
  }

  await apagarDoBucket(supabase, anterior.logoPath);
  return { ok: true, id: empresaId, logoPath: caminho };
}

/** Tira o logo: limpa a coluna e apaga o arquivo. */
export async function removerLogoDaEmpresa(
  empresaId: string,
  fonte?: FonteDoCliente,
): Promise<ResultadoDeLogo> {
  const { supabase } = await abrir(fonte);

  const anterior = await logoAtual(supabase, empresaId);
  if (anterior.erro) return anterior;

  const { data, error } = await supabase
    .from("empresas")
    .update({ logo_path: null })
    .eq("id", empresaId)
    .select("id");

  if (error) {
    registrarFalha("empresas.update (remover logo)", error);
    return { erro: mensagemDoBanco(error, "Não foi possível remover o logo.") };
  }
  if (!data?.length) {
    return { erro: "A empresa não foi encontrada, ou você não pode editá-la." };
  }

  await apagarDoBucket(supabase, anterior.logoPath);
  return { ok: true, id: empresaId, logoPath: null };
}

type Cliente = Awaited<ReturnType<typeof abrir>>["supabase"];

async function logoAtual(
  supabase: Cliente,
  empresaId: string,
): Promise<ResultadoDeLogo> {
  const { data, error } = await supabase
    .from("empresas")
    .select("logo_path")
    .eq("id", empresaId)
    .maybeSingle();

  if (error) {
    registrarFalha("empresas.select (logo)", error);
    return { erro: "Não foi possível ler a empresa. Tente de novo em instantes." };
  }
  if (!data) {
    return { erro: "A empresa não foi encontrada, ou você não pode editá-la." };
  }
  return { ok: true, logoPath: data.logo_path };
}

/** O arquivo velho sai do bucket. Falhar aqui só deixa lixo, nunca tela errada. */
async function apagarDoBucket(supabase: Cliente, caminho: string | null | undefined) {
  if (!caminho) return;
  const { data, error } = await supabase.storage.from(BUCKET_LOGOS).remove([caminho]);

  // Falhar aqui não desfaz nada: o logo novo já está gravado e apontado, e o
  // pior caso é um arquivo órfão no bucket. O caminho vai no registro para a
  // limpeza depois saber qual é.
  if (error) {
    registrarFalha(`storage.remove (logo ${caminho})`, error);
    return;
  }

  // Lista vazia sem erro é o jeito do Storage dizer que não achou o que
  // apagar: ele procura o objeto com o token de quem chamou antes de apagar,
  // e sem policy de select em `storage.objects` a linha é invisível. Foi
  // assim que os órfãos de 20/10/2026 apareceram sem deixar rastro nenhum.
  if (!data?.length) {
    registrarFalha(
      `storage.remove (logo ${caminho})`,
      "nada foi apagado e o Storage não acusou erro: confira a policy de select de storage.objects para o bucket.",
    );
  }
}

/**
 * Atualiza só o que veio, sem apagar o resto.
 *
 * `salvarEmpresa` grava a linha inteira, que é o certo para o formulário: ele
 * sempre manda todos os campos. O MCP manda um ou dois, então aqui a empresa
 * é lida antes e o que não veio continua como está.
 */
export async function atualizarEmpresa(
  id: string,
  mudancas: Partial<EmpresaDigitada>,
  fonte?: FonteDoCliente,
): Promise<ResultadoDeCadastro> {
  const { supabase } = await abrir(fonte);

  const { data: atual, error } = await supabase
    .from("empresas")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    registrarFalha("empresas.select (atualizar)", error);
    return { erro: "Não foi possível ler a empresa. Tente de novo em instantes." };
  }
  if (!atual) {
    return { erro: "A empresa não foi encontrada, ou você não pode editá-la." };
  }

  const completo: EmpresaDigitada = {
    nome: mudancas.nome ?? atual.nome,
    cnpj: mudancas.cnpj ?? atual.cnpj ?? "",
    site: mudancas.site ?? atual.site ?? "",
    cidade: mudancas.cidade ?? atual.cidade ?? "",
    uf: mudancas.uf ?? atual.uf ?? "",
    segmento: mudancas.segmento ?? atual.segmento ?? "",
    lote: mudancas.lote ?? atual.lote ?? "",
    faixaFaturamento: mudancas.faixaFaturamento ?? atual.faixa_faturamento ?? "",
    estagio: mudancas.estagio ?? atual.estagio,
    // Os opcionais só entram quando vieram: ausente quer dizer "não mexa".
    ...(mudancas.razaoSocial !== undefined ? { razaoSocial: mudancas.razaoSocial } : {}),
    ...(mudancas.score !== undefined ? { score: mudancas.score } : {}),
    ...(mudancas.descricao !== undefined ? { descricao: mudancas.descricao } : {}),
    ...(mudancas.instagram !== undefined ? { instagram: mudancas.instagram } : {}),
    ...(mudancas.whatsapp !== undefined ? { whatsapp: mudancas.whatsapp } : {}),
  };

  return salvarEmpresa(id, completo, supabase);
}
