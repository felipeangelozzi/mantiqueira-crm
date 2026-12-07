import { Banner, Button } from "@/components/ui";
import { envioInteressa, type EstadoEnvio } from "@/lib/envio";

export interface AvisosGlobaisProps {
  envio: EstadoEnvio;
  /** A faixa de limite atingido só aparece no painel de Sequências. */
  mostrarLimite?: boolean;
  /** Alguma consulta da página falhou. Vem antes de qualquer outro aviso. */
  comErro?: boolean;
  /** Dentro de Configurações, as faixas não mandam ir para Configurações. */
  dentroDeConfiguracoes?: boolean;
}

/**
 * Faixas que valem para o app inteiro.
 * Nunca dois banners de erro ao mesmo tempo: a lista é uma escada, e só o
 * primeiro caso que bate é mostrado.
 *
 * DESDE A ADM-44 AS FAIXAS DE ENVIO FALAM DA CONTA DE QUEM ESTÁ OLHANDO, e
 * só aparecem para quem alcança Sequências. Antes, "Gmail desconectado"
 * aparecia no topo de todas as telas de todo membro, inclusive de quem não
 * abre a área e não tem o que fazer a respeito.
 */
export function AvisosGlobais({
  envio,
  mostrarLimite,
  comErro,
  dentroDeConfiguracoes,
}: AvisosGlobaisProps) {
  if (comErro || envio.situacao === "erro") {
    return (
      <Banner
        tom="erro"
        titulo="Não foi possível carregar os dados. Tente de novo em instantes."
        texto="Se continuar assim, avise quem administra o sistema."
      />
    );
  }

  // Quem não alcança Sequências não vê nada sobre envio.
  if (!envioInteressa(envio)) return null;

  if (envio.situacao === "desconectado") {
    return (
      <Banner
        tom="erro"
        titulo="Gmail desconectado. Os envios desta conta estão pausados."
        texto={
          dentroDeConfiguracoes ? undefined : "Reconecte para a fila voltar a andar."
        }
        acao={
          dentroDeConfiguracoes ? undefined : (
            <Button href="/configuracoes">Reconectar Gmail</Button>
          )
        }
      />
    );
  }

  if (envio.situacao === "sem_conta") {
    return (
      <Banner
        tom="atencao"
        titulo="Você ainda não conectou seu Gmail."
        texto={
          dentroDeConfiguracoes
            ? undefined
            : "Conecte para que suas sequências enviem pela sua caixa."
        }
        acao={
          dentroDeConfiguracoes ? undefined : (
            <Button href="/configuracoes">Conectar Gmail</Button>
          )
        }
      />
    );
  }

  if (envio.situacao === "desativado") {
    return (
      <Banner
        tom="atencao"
        titulo="Sua conta de envio está desativada. Nenhum e-mail sai por ela."
        texto={dentroDeConfiguracoes ? undefined : "Reative em Configurações."}
        acao={
          dentroDeConfiguracoes ? undefined : (
            <Button href="/configuracoes">Ir para Configurações</Button>
          )
        }
      />
    );
  }

  if (mostrarLimite && envio.limiteAtingido) {
    return (
      <Banner
        tom="atencao"
        titulo="Limite diário atingido. Os envios voltam amanhã."
        texto={`${envio.enviadosHoje} de ${envio.limiteDiario} e-mails enviados hoje pela sua conta.`}
      />
    );
  }

  return null;
}
