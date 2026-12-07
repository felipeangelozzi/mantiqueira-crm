"use client";

import { useActionState, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Banner, Button, TextField } from "@/components/ui";
import {
  alternarSuperAdmin,
  convidarMembro,
  trocarPerfil,
  type EstadoAcesso,
  type EstadoConvite,
} from "./acoes";

const VAZIO: EstadoConvite = {};

export interface OpcaoDePerfil {
  id: string;
  nome: string;
}

/** O seletor de perfil, com o mesmo desenho dos outros campos do sistema. */
function CampoDePerfil({
  perfis,
  valor,
  onChange,
  name,
  rotulo = "Perfil",
  id,
}: {
  perfis: OpcaoDePerfil[];
  valor: string;
  onChange?: (valor: string) => void;
  name?: string;
  rotulo?: string;
  id?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-[12.5px] text-texto-suave">
      {rotulo}
      <select
        id={id}
        name={name}
        value={valor}
        onChange={(e) => onChange?.(e.target.value)}
        className="h-[38px] rounded-controle border border-linha bg-fundo px-3 text-sm font-normal text-texto outline-none focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
      >
        <option value="">Escolha</option>
        {perfis.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nome}
          </option>
        ))}
      </select>
    </label>
  );
}

/* ----------------------------------------------------- Convidar alguém */

function EnviarConvite() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Enviando" : "Enviar convite"}
    </Button>
  );
}

/**
 * O convite, no rodapé do card.
 *
 * Formulário à vista, e não diálogo: são três campos, e um diálogo seria um
 * clique a mais para chegar ao mesmo lugar (Fitts e Hick-Hyman, seção 7.2).
 *
 * Desde a ADM-64 o campo Perfil é um id de `perfis`, não mais "admin" ou
 * "comercial": é ele que o gatilho copia para `membros.perfil_id` quando a
 * pessoa entra.
 */
export function FormularioConvite({ perfis }: { perfis: OpcaoDePerfil[] }) {
  const [estado, acao] = useActionState(convidarMembro, VAZIO);
  const [perfil, setPerfil] = useState("");

  return (
    <form action={acao} className="flex flex-col gap-3 px-5 py-4">
      <div className="flex flex-wrap items-end gap-3">
        <TextField
          rotulo="Nome"
          name="nome"
          placeholder="Ana Lima"
          autoComplete="off"
          required
          className="min-w-[200px] flex-1"
        />
        <TextField
          rotulo="Convidar por e-mail"
          name="email"
          type="email"
          placeholder="nome@orbitasolutions.com.br"
          autoComplete="off"
          required
          className="min-w-[280px] flex-[1.4]"
        />

        <CampoDePerfil
          perfis={perfis}
          valor={perfil}
          onChange={setPerfil}
          name="perfilId"
        />

        <EnviarConvite />
      </div>

      {estado.erro ? <Banner tom="erro" titulo={estado.erro} /> : null}
      {estado.aviso ? <Banner tom="acento" titulo={estado.aviso} /> : null}
    </form>
  );
}

/* ------------------------------------------------------ Reenviar convite */

function Reenviando() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variante="secundario" disabled={pending}>
      {pending ? "Reenviando" : "Reenviar convite"}
    </Button>
  );
}

/**
 * Reenviar não pede confirmação.
 *
 * A heurística 5 pede confirmação em ação destrutiva ou em massa, e reenviar
 * um convite não é nem uma nem outra: o pior resultado é um e-mail repetido.
 * O retorno aparece na própria linha.
 */
export function BotaoReenviar({
  nome,
  email,
  perfilId,
}: {
  nome: string | null;
  email: string;
  perfilId: string | null;
}) {
  const [estado, acao] = useActionState(convidarMembro, VAZIO);

  return (
    <form action={acao} className="flex flex-col items-end gap-1">
      <input type="hidden" name="nome" value={nome ?? email} />
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="perfilId" value={perfilId ?? ""} />
      <input type="hidden" name="reenvio" value="1" />
      <Reenviando />
      {estado.erro ? (
        <span className="max-w-[320px] text-right text-xs text-erro">{estado.erro}</span>
      ) : null}
      {estado.aviso ? (
        <span className="max-w-[320px] text-right text-xs text-texto-suave">
          {estado.aviso}
        </span>
      ) : null}
    </form>
  );
}

/* --------------------------------------------------- Trocar o perfil */

/**
 * O seletor na própria linha da tabela, que salva ao escolher.
 *
 * Sem botão "Salvar": a escolha é um campo só, e pedir confirmação para
 * trocar um valor que a pessoa acabou de escolher seria ruído (heurística 7).
 * Trocar de volta é a mesma operação, então nada aqui é irreversível.
 */
export function SeletorDePerfil({
  userId,
  perfilId,
  perfis,
  desabilitado,
}: {
  userId: string;
  perfilId: string | null;
  perfis: OpcaoDePerfil[];
  /** Super Admin alcança tudo de qualquer jeito: o perfil dele é informativo. */
  desabilitado?: boolean;
}) {
  const [estado, acao] = useActionState<EstadoAcesso, FormData>(trocarPerfil, {});
  const formulario = useRef<HTMLFormElement>(null);

  return (
    <form action={acao} ref={formulario} className="flex flex-col gap-1">
      <input type="hidden" name="userId" value={userId} />
      <select
        name="perfilId"
        defaultValue={perfilId ?? ""}
        disabled={desabilitado}
        aria-label="Perfil da pessoa"
        onChange={() => formulario.current?.requestSubmit()}
        className="h-[34px] w-full rounded-controle border border-linha bg-fundo px-2 text-[13px] text-texto outline-none disabled:cursor-not-allowed disabled:text-texto-suave focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-2"
      >
        <option value="">Sem perfil</option>
        {perfis.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nome}
          </option>
        ))}
      </select>
      {estado.erro ? <span className="text-xs text-erro">{estado.erro}</span> : null}
    </form>
  );
}

/* ---------------------------------------------------------- Super Admin */

function BotaoDoSuper({ promover }: { promover: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variante={promover ? "secundario" : "perigo"} disabled={pending}>
      {pending ? "Salvando" : promover ? "Promover a Super Admin" : "Remover Super Admin"}
    </Button>
  );
}

/**
 * Promove ou remove Super Admin.
 *
 * O botão do último Super Admin nasce desabilitado, com o motivo à vista: a
 * heurística 5 pede prevenir o erro, não explicá-lo depois do clique. A trava
 * de verdade continua no banco, num gatilho que vale para qualquer caminho.
 */
export function BotaoSuperAdmin({
  userId,
  superAdmin,
  ehUltimoSuperAdmin,
}: {
  userId: string;
  superAdmin: boolean;
  ehUltimoSuperAdmin: boolean;
}) {
  const [estado, acao] = useActionState<EstadoAcesso, FormData>(alternarSuperAdmin, {});
  const travado = superAdmin && ehUltimoSuperAdmin;

  if (travado) {
    return (
      <span className="text-right text-xs text-texto-suave">
        O sistema precisa de pelo menos um Super Admin.
      </span>
    );
  }

  return (
    <form action={acao} className="flex flex-col items-end gap-1">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="promover" value={superAdmin ? "0" : "1"} />
      <BotaoDoSuper promover={!superAdmin} />
      {estado.erro ? (
        <span className="max-w-[320px] text-right text-xs text-erro">{estado.erro}</span>
      ) : null}
    </form>
  );
}
