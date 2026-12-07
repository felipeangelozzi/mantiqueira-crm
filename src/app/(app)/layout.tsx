import type { ReactNode } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { AreaSemAcesso } from "@/components/layout/AreaSemAcesso";
import { BarraInferior } from "@/components/layout/BarraInferior";
import { BarraLateral } from "@/components/layout/BarraLateral";
import { BuscaDePaginas } from "@/components/layout/BuscaDePaginas";
import { acessoAtual } from "@/lib/acesso";
import { contextoApp } from "@/lib/contextoApp";
import { contarPrecisaAcao } from "@/lib/consultas/hoje";
import { COOKIE_MENU, ehMenuRecolhido } from "@/lib/menuRecolhido";
import { areaBloqueada } from "@/lib/permissoes";
import { AREA } from "@/lib/rotulos";
import { CABECALHO_CAMINHO } from "@/lib/sessao";

export default async function LayoutApp({ children }: { children: ReactNode }) {
  // As quatro em paralelo. O acessoAtual fica em cache por requisição, então a
  // chamada direta e a de dentro do contextoApp custam uma ida só.
  const [acesso, contexto, precisaAcao, armazem, cabecalhos] = await Promise.all([
    acessoAtual(),
    contextoApp(),
    contarPrecisaAcao(),
    cookies(),
    headers(),
  ]);

  if (acesso.situacao === "deslogado") redirect("/entrar");
  if (acesso.situacao === "sem_membro") redirect("/sem-acesso");

  // "erro" não redireciona: o layout aparece e a página mostra a faixa de erro,
  // para a falha ficar visível em vez de virar uma tela de login confusa.
  const { nome, papel, iniciais, envio, permissoes } = contexto;

  // Lido no servidor: a barra já sai do tamanho certo, sem piscar.
  const recolhido = ehMenuRecolhido(armazem.get(COOKIE_MENU)?.value);

  /*
    A trava de área mora aqui, e não em cada página (ADM-64).

    O caminho vem do middleware pelo cabeçalho; um layout do App Router não
    recebe o endereço. Barrar num lugar só vale mais que espalhar a checagem
    por dezenas de páginas, onde o primeiro esquecimento seria um furo.

    Isto NÃO substitui a policy: quem tem a área em sem_acesso não leria nada
    do banco de qualquer jeito. O que esta tela faz é dizer o motivo, em vez
    de mostrar uma lista vazia.
  */
  const caminho = cabecalhos.get(CABECALHO_CAMINHO) ?? "";
  const barrada = acesso.situacao === "ok" ? areaBloqueada(caminho, permissoes) : null;

  return (
    <>
      <div className="flex min-h-dvh flex-wrap">
        <BarraLateral
          nome={nome}
          papel={papel}
          iniciais={iniciais}
          envio={envio}
          contagens={{ "/hoje": precisaAcao }}
          recolhidoInicial={recolhido}
          permissoes={permissoes}
        />
        {/*
          Os 100px abrem espaço para a barra inferior (76px) e para o aviso de
          tarefas, que flutua acima dela. A área segura entra por cima: sem
          ela, no iPhone, o último cartão da lista fica sob a faixa de gestos.
        */}
        <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-6 px-4 pb-[calc(100px+env(safe-area-inset-bottom,0px))] md:px-10 md:pb-12 md:pt-7">
          {barrada ? <AreaSemAcesso area={AREA[barrada]} /> : children}
        </main>
      </div>
      <BarraInferior permissoes={permissoes} />
      <BuscaDePaginas permissoes={permissoes} />
    </>
  );
}
