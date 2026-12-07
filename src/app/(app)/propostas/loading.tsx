import {
  EsqueletoCabecalho,
  EsqueletoCartao,
} from "@/components/layout/EsqueletoPagina";
import { EsqueletoDeLista } from "@/components/listas/Paginacao";

/** Formato real da consulta de propostas: cabeçalho, filtros e a lista. */
export default function Carregando() {
  return (
    <>
      <EsqueletoCabecalho />
      <EsqueletoCartao altura={180} />
      <EsqueletoDeLista linhas={8} colunas={6} />
    </>
  );
}
