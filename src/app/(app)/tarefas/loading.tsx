import {
  EsqueletoCabecalho,
  EsqueletoCartao,
} from "@/components/layout/EsqueletoPagina";
import { EsqueletoDeLista } from "@/components/listas/Paginacao";

/** Formato real da consulta de tarefas: cabeçalho, filtros e a lista. */
export default function Carregando() {
  return (
    <>
      <EsqueletoCabecalho />
      <EsqueletoCartao altura={140} />
      <EsqueletoDeLista linhas={8} colunas={5} />
    </>
  );
}
