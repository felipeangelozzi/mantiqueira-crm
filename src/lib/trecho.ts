/**
 * O app e o motor limpam o trecho da resposta com a mesma regra. O arquivo de
 * verdade vive junto da Edge Function, que é quem grava; aqui só reexportamos,
 * para a tela não precisar conhecer o caminho da função.
 *
 * Reexportar, e não copiar, evita o risco de um lado mudar sozinho: os
 * registros já gravados passam pela mesma limpeza na hora de exibir.
 */
export {
  SEM_TEXTO,
  decodificarEntidades,
  inicioDaCitacao,
  limparTrecho,
} from "../../supabase/functions/motor-envios/trecho.ts";
