import { Banner, Card, EmptyState, Icone, StatusBadge } from "@/components/ui";
import { ColunaOrdenavel } from "@/components/listas/Ordem";
import { Paginacao } from "@/components/listas/Paginacao";
import { listarAcessos, type LinhaDoAcesso } from "@/lib/consultas/acessos";
import { nomeNaLista } from "@/lib/convite";
import { formatarData, formatarDataHora } from "@/lib/datas";
import { POR_PAGINA, queryDeMembros, type FiltrosMembros } from "@/lib/filtros";
import { BotaoReenviar, BotaoSuperAdmin, SeletorDePerfil, type OpcaoDePerfil } from "./AcoesMembro";

/** Pessoa, E-mail, Perfil, Último acesso e a coluna das ações. */
const COLUNAS =
  "grid grid-cols-[1.4fr_1.2fr] gap-4 md:grid-cols-[1.4fr_1.4fr_180px_150px_230px]";

function Iniciais({ nome }: { nome: string }) {
  const letras = nome
    .split(/[\s._@-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  return (
    <span className="inline-flex size-8 flex-none items-center justify-center rounded-full bg-tag-fundo text-xs font-semibold text-tag-texto">
      {letras}
    </span>
  );
}

/** O convite ainda não é uma pessoa no sistema: envelope tracejado, não iniciais. */
function Envelope() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex size-8 flex-none items-center justify-center rounded-full border border-dashed border-linha text-texto-suave"
    >
      <Icone nome="email" tamanho={14} />
    </span>
  );
}

function Linha({
  linha,
  perfis,
  meuUserId,
  ehUltimoSuperAdmin,
}: {
  linha: LinhaDoAcesso;
  perfis: OpcaoDePerfil[];
  meuUserId: string | null;
  ehUltimoSuperAdmin: boolean;
}) {
  const nome = nomeNaLista(linha);

  return (
    <li className={`${COLUNAS} items-center px-5 py-3.5`}>
      <div className="flex min-w-0 items-center gap-2.5">
        {linha.tipo === "membro" ? <Iniciais nome={nome} /> : <Envelope />}
        <div className="flex min-w-0 flex-col">
          <span className="flex flex-wrap items-center gap-2">
            <span
              className={
                linha.tipo === "membro"
                  ? "truncate font-semibold"
                  : "truncate text-texto-2"
              }
            >
              {nome}
            </span>
            {linha.tipo === "membro" && linha.userId === meuUserId ? (
              <span className="flex-none text-xs text-texto-suave">você</span>
            ) : null}
            {linha.tipo === "membro" && linha.superAdmin ? (
              <StatusBadge tom="acento">Super Admin</StatusBadge>
            ) : null}
          </span>

          {linha.tipo === "convite" ? (
            <span className="text-[12px] text-texto-suave">
              Convite pendente · convidado em {formatarData(linha.criadoEm)}
            </span>
          ) : null}

          {/*
            No celular as colunas de perfil e de último acesso somem. O perfil
            é a informação da tela, então ele volta aqui como texto. Trocar o
            perfil segue só no computador: o seletor é a ação de risco desta
            lista, e ela pede a tabela inteira à vista.
          */}
          {linha.tipo === "membro" ? (
            <span className="text-[12px] text-texto-suave md:hidden">
              {linha.perfilNome ?? "Sem perfil"} ·{" "}
              {linha.ultimoAcessoEm
                ? formatarDataHora(linha.ultimoAcessoEm)
                : "nunca entrou"}
            </span>
          ) : null}
        </div>
      </div>

      <div className="min-w-0 truncate text-texto-2">{linha.email}</div>

      {/* O perfil do convite ainda não é editável: ele vira perfil de verdade
          quando a pessoa entra. Trocar antes disso seria editar um convite,
          e o caminho para isso é reenviar com o perfil certo. */}
      <div className="hidden md:block">
        {linha.tipo === "membro" ? (
          <SeletorDePerfil
            userId={linha.userId}
            perfilId={linha.perfilId}
            perfis={perfis}
            desabilitado={linha.superAdmin}
          />
        ) : (
          <span className="text-[13px] text-texto-suave">
            {linha.perfilNome ?? "Sem perfil"}
          </span>
        )}
      </div>

      <div className="hidden text-[12.5px] text-texto-suave md:block">
        {linha.tipo === "membro" && linha.ultimoAcessoEm
          ? formatarDataHora(linha.ultimoAcessoEm)
          : "Nunca entrou"}
      </div>

      <div className="col-span-2 flex justify-end md:col-span-1">
        {linha.tipo === "convite" ? (
          <BotaoReenviar
            nome={linha.nome}
            email={linha.email}
            perfilId={linha.perfilId}
          />
        ) : (
          <BotaoSuperAdmin
            userId={linha.userId}
            superAdmin={linha.superAdmin}
            ehUltimoSuperAdmin={ehUltimoSuperAdmin}
          />
        )}
      </div>
    </li>
  );
}

/**
 * Quem tem acesso ao CRM Mantiqueira (ADM-59, refeita na ADM-64).
 *
 * Uma lista só, com os convites pendentes entre os membros. Só o Super Admin
 * chega aqui: a aba Acessos não existe para mais ninguém, e a função do banco
 * que alimenta esta lista devolve vazio para quem não é.
 */
export async function TabelaMembros({
  filtros,
  perfis,
  meuUserId,
}: {
  filtros: FiltrosMembros;
  perfis: OpcaoDePerfil[];
  meuUserId: string | null;
}) {
  const resultado = await listarAcessos(filtros);

  if (resultado.situacao === "erro") {
    return (
      <Banner
        tom="erro"
        titulo="Não foi possível carregar os dados. Tente de novo em instantes."
      />
    );
  }

  const { linhas, total } = resultado.dados;

  // Com um Super Admin só, o botão de remover nasce travado, com o motivo à
  // vista. A trava de verdade é o gatilho do banco.
  const quantosSuper = linhas.filter(
    (l) => l.tipo === "membro" && l.superAdmin,
  ).length;

  const href = (campo: string, decrescente: boolean) =>
    `/configuracoes/acessos${queryDeMembros({
      ...filtros,
      ordem: campo as FiltrosMembros["ordem"],
      decrescente,
      pagina: 1,
    })}`;

  return (
    <Card titulo="Membros" semPadding>
      <div
        className={`${COLUNAS} border-y border-linha px-5 py-3 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-texto-suave`}
      >
        <ColunaOrdenavel
          chave="nome"
          ordemAtual={filtros.ordem}
          decrescente={filtros.decrescente}
          href={href}
        >
          Pessoa
        </ColunaOrdenavel>
        <ColunaOrdenavel
          chave="email"
          ordemAtual={filtros.ordem}
          decrescente={filtros.decrescente}
          href={href}
        >
          E-mail
        </ColunaOrdenavel>
        <div className="hidden md:block">
          <ColunaOrdenavel
            chave="perfil"
            ordemAtual={filtros.ordem}
            decrescente={filtros.decrescente}
            href={href}
          >
            Perfil
          </ColunaOrdenavel>
        </div>
        <div className="hidden md:block">
          <ColunaOrdenavel
            chave="acesso"
            ordemAtual={filtros.ordem}
            decrescente={filtros.decrescente}
            href={href}
            comecaDecrescente
          >
            Último acesso
          </ColunaOrdenavel>
        </div>
        <div className="hidden md:block" />
      </div>

      {linhas.length === 0 ? (
        <EmptyState
          icone="busca"
          titulo="Nenhuma pessoa com esses filtros."
          texto="Limpe a busca ou escolha outro perfil."
        />
      ) : (
        <ul className="m-0 flex list-none flex-col divide-y divide-linha p-0">
          {linhas.map((linha) => (
            <Linha
              key={`${linha.tipo}-${linha.email}`}
              linha={linha}
              perfis={perfis}
              meuUserId={meuUserId}
              ehUltimoSuperAdmin={quantosSuper <= 1}
            />
          ))}
        </ul>
      )}

      <div className="border-t border-linha">
        <Paginacao
          pagina={filtros.pagina}
          porPagina={POR_PAGINA}
          total={total}
          nome="pessoas"
          href={(pagina) =>
            `/configuracoes/acessos${queryDeMembros({ ...filtros, pagina })}`
          }
        />
      </div>
    </Card>
  );
}
