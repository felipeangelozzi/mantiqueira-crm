export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      midia_canais: {
        Row: {
          ativo: boolean
          checklist: string[]
          cor: string
          criado_em: string
          criado_por: string | null
          id: string
          nome: string
          ordem: number
          rotacao_pilares: string[]
        }
        Insert: {
          ativo?: boolean
          checklist?: string[]
          cor?: string
          criado_em?: string
          criado_por?: string | null
          id?: string
          nome: string
          ordem?: number
          rotacao_pilares?: string[]
        }
        Update: {
          ativo?: boolean
          checklist?: string[]
          cor?: string
          criado_em?: string
          criado_por?: string | null
          id?: string
          nome?: string
          ordem?: number
          rotacao_pilares?: string[]
        }
        Relationships: []
      }
      midia_metas: {
        Row: {
          ativo: boolean
          canal_id: string
          dias_semana: number[]
          formato: string
          hora: string
          id: string
          por_semana: number
          segue_rotacao: boolean
        }
        Insert: {
          ativo?: boolean
          canal_id: string
          dias_semana?: number[]
          formato: string
          hora?: string
          id?: string
          por_semana: number
          segue_rotacao?: boolean
        }
        Update: {
          ativo?: boolean
          canal_id?: string
          dias_semana?: number[]
          formato?: string
          hora?: string
          id?: string
          por_semana?: number
          segue_rotacao?: boolean
        }
        Relationships: []
      }
      midia_pautas: {
        Row: {
          alcance: number | null
          ativo: boolean
          atualizado_em: string
          atualizado_via: string
          canal_id: string
          checklist_feito: string[]
          comentarios: number | null
          compartilhamentos: number | null
          conversas: number | null
          criado_em: string
          criado_por: string | null
          criado_via: string
          curtidas: number | null
          etapa: string
          formato: string
          id: string
          legenda: string | null
          link_arquivos: string | null
          link_publicado: string | null
          metricas_em: string | null
          pilar_id: string | null
          publicado_em: string | null
          publicar_em: string | null
          responsavel_id: string | null
          roteiro: string | null
          salvamentos: number | null
          seguidores: number | null
          titulo: string
        }
        Insert: {
          alcance?: number | null
          ativo?: boolean
          atualizado_em?: string
          atualizado_via?: string
          canal_id: string
          checklist_feito?: string[]
          comentarios?: number | null
          compartilhamentos?: number | null
          conversas?: number | null
          criado_em?: string
          criado_por?: string | null
          criado_via?: string
          curtidas?: number | null
          etapa?: string
          formato: string
          id?: string
          legenda?: string | null
          link_arquivos?: string | null
          link_publicado?: string | null
          metricas_em?: string | null
          pilar_id?: string | null
          publicado_em?: string | null
          publicar_em?: string | null
          responsavel_id?: string | null
          roteiro?: string | null
          salvamentos?: number | null
          seguidores?: number | null
          titulo: string
        }
        Update: {
          alcance?: number | null
          ativo?: boolean
          atualizado_em?: string
          atualizado_via?: string
          canal_id?: string
          checklist_feito?: string[]
          comentarios?: number | null
          compartilhamentos?: number | null
          conversas?: number | null
          criado_em?: string
          criado_por?: string | null
          criado_via?: string
          curtidas?: number | null
          etapa?: string
          formato?: string
          id?: string
          legenda?: string | null
          link_arquivos?: string | null
          link_publicado?: string | null
          metricas_em?: string | null
          pilar_id?: string | null
          publicado_em?: string | null
          publicar_em?: string | null
          responsavel_id?: string | null
          roteiro?: string | null
          salvamentos?: number | null
          seguidores?: number | null
          titulo?: string
        }
        Relationships: []
      }
      midia_pilares: {
        Row: {
          ativo: boolean
          cor: string
          criado_em: string
          criado_por: string | null
          id: string
          nome: string
          ordem: number
          pergunta: string | null
          peso: number | null
        }
        Insert: {
          ativo?: boolean
          cor?: string
          criado_em?: string
          criado_por?: string | null
          id?: string
          nome: string
          ordem?: number
          pergunta?: string | null
          peso?: number | null
        }
        Update: {
          ativo?: boolean
          cor?: string
          criado_em?: string
          criado_por?: string | null
          id?: string
          nome?: string
          ordem?: number
          pergunta?: string | null
          peso?: number | null
        }
        Relationships: []
      }
      raspagem_itens: {
        Row: {
          avaliacoes_google: number | null
          bairro: string | null
          categoria_google: string | null
          cep: string | null
          cidade: string | null
          empresa_id: string | null
          endereco: string | null
          google_maps_url: string | null
          google_place_id: string
          grupo: string | null
          id: string
          instagram: string | null
          latitude: number | null
          longitude: number | null
          nome: string
          nota_google: number | null
          raspagem_id: string
          score_bairro: number
          score_contato: number
          score_demanda: number
          score_parcial: number
          segmento: string | null
          site: string | null
          situacao: string
          telefone: string | null
          uf: string | null
          whatsapp: string | null
        }
        Insert: {
          avaliacoes_google?: number | null
          bairro?: string | null
          categoria_google?: string | null
          cep?: string | null
          cidade?: string | null
          empresa_id?: string | null
          endereco?: string | null
          google_maps_url?: string | null
          google_place_id: string
          grupo?: string | null
          id?: string
          instagram?: string | null
          latitude?: number | null
          longitude?: number | null
          nome: string
          nota_google?: number | null
          raspagem_id: string
          score_bairro?: number
          score_contato?: number
          score_demanda?: number
          score_parcial?: number
          segmento?: string | null
          site?: string | null
          situacao?: string
          telefone?: string | null
          uf?: string | null
          whatsapp?: string | null
        }
        Update: {
          avaliacoes_google?: number | null
          bairro?: string | null
          categoria_google?: string | null
          cep?: string | null
          cidade?: string | null
          empresa_id?: string | null
          endereco?: string | null
          google_maps_url?: string | null
          google_place_id?: string
          grupo?: string | null
          id?: string
          instagram?: string | null
          latitude?: number | null
          longitude?: number | null
          nome?: string
          nota_google?: number | null
          raspagem_id?: string
          score_bairro?: number
          score_contato?: number
          score_demanda?: number
          score_parcial?: number
          segmento?: string | null
          site?: string | null
          situacao?: string
          telefone?: string | null
          uf?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      raspagens: {
        Row: {
          atualizado_em: string
          consultas: string[]
          criado_em: string
          criado_por: string | null
          erro: string | null
          id: string
          importados: number
          limite_por_consulta: number
          novos: number
          outscraper_id: string | null
          situacao: string
          total: number
        }
        Insert: {
          atualizado_em?: string
          consultas: string[]
          criado_em?: string
          criado_por?: string | null
          erro?: string | null
          id?: string
          importados?: number
          limite_por_consulta?: number
          novos?: number
          outscraper_id?: string | null
          situacao?: string
          total?: number
        }
        Update: {
          atualizado_em?: string
          consultas?: string[]
          criado_em?: string
          criado_por?: string | null
          erro?: string | null
          id?: string
          importados?: number
          limite_por_consulta?: number
          novos?: number
          outscraper_id?: string | null
          situacao?: string
          total?: number
        }
        Relationships: []
      }
      atividade_google_tarefa: {
        Row: {
          atividade_id: string
          conta_id: string
          erro: string | null
          erro_em: string | null
          google_tarefa_id: string | null
          sincronizado_em: string | null
        }
        Insert: {
          atividade_id: string
          conta_id: string
          erro?: string | null
          erro_em?: string | null
          google_tarefa_id?: string | null
          sincronizado_em?: string | null
        }
        Update: {
          atividade_id?: string
          conta_id?: string
          erro?: string | null
          erro_em?: string | null
          google_tarefa_id?: string | null
          sincronizado_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "atividade_google_tarefa_conta_id_fkey"
            columns: ["conta_id"]
            isOneToOne: false
            referencedRelation: "contas_envio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atividade_google_tarefa_conta_id_fkey"
            columns: ["conta_id"]
            isOneToOne: false
            referencedRelation: "vw_google_tarefas_status"
            referencedColumns: ["conta_id"]
          },
        ]
      }
      atividades: {
        Row: {
          concluida: boolean
          concluida_em: string | null
          concluida_via: string | null
          contato_id: string | null
          criado_por: string | null
          dados: Json
          descricao: string | null
          empresa_id: string | null
          id: string
          negocio_id: string | null
          ocorrido_em: string
          origem: string
          responsavel_id: string | null
          tipo: string
          titulo: string | null
          vence_em: string | null
        }
        Insert: {
          concluida?: boolean
          concluida_em?: string | null
          concluida_via?: string | null
          contato_id?: string | null
          criado_por?: string | null
          dados?: Json
          descricao?: string | null
          empresa_id?: string | null
          id?: string
          negocio_id?: string | null
          ocorrido_em?: string
          origem?: string
          responsavel_id?: string | null
          tipo: string
          titulo?: string | null
          vence_em?: string | null
        }
        Update: {
          concluida?: boolean
          concluida_em?: string | null
          concluida_via?: string | null
          contato_id?: string | null
          criado_por?: string | null
          dados?: Json
          descricao?: string | null
          empresa_id?: string | null
          id?: string
          negocio_id?: string | null
          ocorrido_em?: string
          origem?: string
          responsavel_id?: string | null
          tipo?: string
          titulo?: string | null
          vence_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "atividades_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "contatos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atividades_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "vw_contatos_lista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atividades_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atividades_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_empresas_lista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atividades_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atividades_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "vw_negocios_lista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atividades_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "membros"
            referencedColumns: ["user_id"]
          },
        ]
      }
      conexoes_mcp: {
        Row: {
          autorizado_em: string
          client_id: string
          id: string
          nome_cliente: string | null
          revogado_em: string | null
          ultimo_uso_em: string | null
          user_id: string
        }
        Insert: {
          autorizado_em?: string
          client_id: string
          id?: string
          nome_cliente?: string | null
          revogado_em?: string | null
          ultimo_uso_em?: string | null
          user_id: string
        }
        Update: {
          autorizado_em?: string
          client_id?: string
          id?: string
          nome_cliente?: string | null
          revogado_em?: string | null
          ultimo_uso_em?: string | null
          user_id?: string
        }
        Relationships: []
      }
      configuracoes: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          chave: string
          valor: Json
        }
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          chave: string
          valor?: Json
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          chave?: string
          valor?: Json
        }
        Relationships: []
      }
      contas_envio: {
        Row: {
          assinatura: string | null
          ativa: boolean
          criado_em: string
          email: string
          envios_pausados_em: string | null
          escopos: string[]
          id: string
          limite_diario: number
          nome_remetente: string
          provedor: string
          tarefas_ativo: boolean
          tarefas_erro: string | null
          tarefas_lido_em: string | null
          tarefas_lista_id: string | null
          tarefas_sincronizado_em: string | null
          user_id: string | null
          vault_secret_id: string | null
        }
        Insert: {
          assinatura?: string | null
          ativa?: boolean
          criado_em?: string
          email: string
          envios_pausados_em?: string | null
          escopos?: string[]
          id?: string
          limite_diario?: number
          nome_remetente: string
          provedor?: string
          tarefas_ativo?: boolean
          tarefas_erro?: string | null
          tarefas_lido_em?: string | null
          tarefas_lista_id?: string | null
          tarefas_sincronizado_em?: string | null
          user_id?: string | null
          vault_secret_id?: string | null
        }
        Update: {
          assinatura?: string | null
          ativa?: boolean
          criado_em?: string
          email?: string
          envios_pausados_em?: string | null
          escopos?: string[]
          id?: string
          limite_diario?: number
          nome_remetente?: string
          provedor?: string
          tarefas_ativo?: boolean
          tarefas_erro?: string | null
          tarefas_lido_em?: string | null
          tarefas_lista_id?: string | null
          tarefas_sincronizado_em?: string | null
          user_id?: string | null
          vault_secret_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contas_envio_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "membros"
            referencedColumns: ["user_id"]
          },
        ]
      }
      contatos: {
        Row: {
          atualizado_em: string
          cargo: string | null
          criado_em: string
          descadastrado_em: string | null
          email: string | null
          empresa_id: string | null
          hubspot_id: number | null
          id: string
          nome: string | null
          origem: string
          origem_consentimento: string | null
          papel: string
          qualidade_email: string
          sobrenome: string | null
          telefone: string | null
        }
        Insert: {
          atualizado_em?: string
          cargo?: string | null
          criado_em?: string
          descadastrado_em?: string | null
          email?: string | null
          empresa_id?: string | null
          hubspot_id?: number | null
          id?: string
          nome?: string | null
          origem?: string
          origem_consentimento?: string | null
          papel?: string
          qualidade_email?: string
          sobrenome?: string | null
          telefone?: string | null
        }
        Update: {
          atualizado_em?: string
          cargo?: string | null
          criado_em?: string
          descadastrado_em?: string | null
          email?: string | null
          empresa_id?: string | null
          hubspot_id?: number | null
          id?: string
          nome?: string | null
          origem?: string
          origem_consentimento?: string | null
          papel?: string
          qualidade_email?: string
          sobrenome?: string | null
          telefone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contatos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contatos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_empresas_lista"
            referencedColumns: ["id"]
          },
        ]
      }
      convites: {
        Row: {
          criado_em: string
          email: string
          nome: string | null
          papel: string
          perfil_id: string | null
        }
        Insert: {
          criado_em?: string
          email: string
          nome?: string | null
          papel?: string
          perfil_id?: string | null
        }
        Update: {
          criado_em?: string
          email?: string
          nome?: string | null
          papel?: string
          perfil_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "convites_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      descadastros: {
        Row: {
          criado_em: string
          email: string
          motivo: string | null
        }
        Insert: {
          criado_em?: string
          email: string
          motivo?: string | null
        }
        Update: {
          criado_em?: string
          email?: string
          motivo?: string | null
        }
        Relationships: []
      }
      dispositivos: {
        Row: {
          aprovado_em: string | null
          aprovado_por: string | null
          codigo: string
          criado_em: string
          id: string
          nome: string
          revogado_em: string | null
          token_hash: string
          ultimo_acesso_em: string | null
          user_agent: string | null
          user_id: string
        }
        Insert: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          codigo: string
          criado_em?: string
          id?: string
          nome: string
          revogado_em?: string | null
          token_hash: string
          ultimo_acesso_em?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          codigo?: string
          criado_em?: string
          id?: string
          nome?: string
          revogado_em?: string | null
          token_hash?: string
          ultimo_acesso_em?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      empresas: {
        Row: {
          avaliacoes_google: number | null
          bairro: string | null
          categoria_google: string | null
          cep: string | null
          divida_ativa: boolean | null
          endereco: string | null
          fonte: string | null
          google_maps_url: string | null
          google_place_id: string | null
          grupo: string | null
          instagram: string | null
          latitude: number | null
          longitude: number | null
          nota_google: number | null
          raspado_em: string | null
          score_bairro: number | null
          score_capacidade: number | null
          score_contato: number | null
          score_demanda: number | null
          score_total: number | null
          telefone: string | null
          whatsapp: string | null
          grupo_provisorio: boolean
          atualizado_em: string
          cidade: string | null
          cnpj: string | null
          criado_em: string
          descricao: string | null
          estagio: string
          faixa_faturamento: string | null
          hubspot_id: number | null
          id: string
          logo_path: string | null
          lote: string | null
          nome: string
          origem: string
          razao_social: string | null
          segmento: string | null
          segmentos: string[]
          site: string | null
          uf: string | null
        }
        Insert: {
          avaliacoes_google?: number | null
          bairro?: string | null
          categoria_google?: string | null
          cep?: string | null
          divida_ativa?: boolean | null
          endereco?: string | null
          fonte?: string | null
          google_maps_url?: string | null
          google_place_id?: string | null
          grupo?: string | null
          instagram?: string | null
          latitude?: number | null
          longitude?: number | null
          nota_google?: number | null
          raspado_em?: string | null
          score_bairro?: number | null
          score_capacidade?: number | null
          score_contato?: number | null
          score_demanda?: number | null
          score_total?: number | null
          telefone?: string | null
          whatsapp?: string | null
          grupo_provisorio?: boolean
          atualizado_em?: string
          cidade?: string | null
          cnpj?: string | null
          criado_em?: string
          descricao?: string | null
          estagio?: string
          faixa_faturamento?: string | null
          hubspot_id?: number | null
          id?: string
          logo_path?: string | null
          lote?: string | null
          nome: string
          origem?: string
          razao_social?: string | null
          segmento?: string | null
          segmentos?: string[]
          site?: string | null
          uf?: string | null
        }
        Update: {
          avaliacoes_google?: number | null
          bairro?: string | null
          categoria_google?: string | null
          cep?: string | null
          divida_ativa?: boolean | null
          endereco?: string | null
          fonte?: string | null
          google_maps_url?: string | null
          google_place_id?: string | null
          grupo?: string | null
          instagram?: string | null
          latitude?: number | null
          longitude?: number | null
          nota_google?: number | null
          raspado_em?: string | null
          score_bairro?: number | null
          score_capacidade?: number | null
          score_contato?: number | null
          score_demanda?: number | null
          score_total?: number | null
          telefone?: string | null
          whatsapp?: string | null
          grupo_provisorio?: boolean
          atualizado_em?: string
          cidade?: string | null
          cnpj?: string | null
          criado_em?: string
          descricao?: string | null
          estagio?: string
          faixa_faturamento?: string | null
          hubspot_id?: number | null
          id?: string
          logo_path?: string | null
          lote?: string | null
          nome?: string
          origem?: string
          razao_social?: string | null
          segmento?: string | null
          segmentos?: string[]
          site?: string | null
          uf?: string | null
        }
        Relationships: []
      }
      envios: {
        Row: {
          assunto: string | null
          conta_envio_id: string | null
          contato_id: string
          corpo_renderizado: string | null
          enviado_em: string
          erro: string | null
          gmail_message_id: string | null
          gmail_thread_id: string | null
          id: string
          inscricao_id: string
          message_id_rfc: string | null
          passo_id: string | null
          status: string
        }
        Insert: {
          assunto?: string | null
          conta_envio_id?: string | null
          contato_id: string
          corpo_renderizado?: string | null
          enviado_em?: string
          erro?: string | null
          gmail_message_id?: string | null
          gmail_thread_id?: string | null
          id?: string
          inscricao_id: string
          message_id_rfc?: string | null
          passo_id?: string | null
          status?: string
        }
        Update: {
          assunto?: string | null
          conta_envio_id?: string | null
          contato_id?: string
          corpo_renderizado?: string | null
          enviado_em?: string
          erro?: string | null
          gmail_message_id?: string | null
          gmail_thread_id?: string | null
          id?: string
          inscricao_id?: string
          message_id_rfc?: string | null
          passo_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "envios_conta_envio_id_fkey"
            columns: ["conta_envio_id"]
            isOneToOne: false
            referencedRelation: "contas_envio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "envios_conta_envio_id_fkey"
            columns: ["conta_envio_id"]
            isOneToOne: false
            referencedRelation: "vw_google_tarefas_status"
            referencedColumns: ["conta_id"]
          },
          {
            foreignKeyName: "envios_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "contatos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "envios_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "vw_contatos_lista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "envios_inscricao_id_fkey"
            columns: ["inscricao_id"]
            isOneToOne: false
            referencedRelation: "inscricoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "envios_inscricao_id_fkey"
            columns: ["inscricao_id"]
            isOneToOne: false
            referencedRelation: "vw_fila_envios"
            referencedColumns: ["inscricao_id"]
          },
          {
            foreignKeyName: "envios_passo_id_fkey"
            columns: ["passo_id"]
            isOneToOne: false
            referencedRelation: "sequencia_passos"
            referencedColumns: ["id"]
          },
        ]
      }
      etapa_campos: {
        Row: {
          ativo: boolean
          atualizado_em: string
          criado_em: string
          etapa_id: string
          id: string
          nome: string
          obrigatorio: boolean
          opcoes: string[]
          ordem: number
          tipo: string
        }
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          etapa_id: string
          id?: string
          nome: string
          obrigatorio?: boolean
          opcoes?: string[]
          ordem?: number
          tipo: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          etapa_id?: string
          id?: string
          nome?: string
          obrigatorio?: boolean
          opcoes?: string[]
          ordem?: number
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "etapa_campos_etapa_id_fkey"
            columns: ["etapa_id"]
            isOneToOne: false
            referencedRelation: "funil_etapas"
            referencedColumns: ["id"]
          },
        ]
      }
      feriados: {
        Row: {
          abrangencia: string
          criado_em: string
          data: string
          nome: string
          tipo: string
        }
        Insert: {
          abrangencia?: string
          criado_em?: string
          data: string
          nome: string
          tipo?: string
        }
        Update: {
          abrangencia?: string
          criado_em?: string
          data?: string
          nome?: string
          tipo?: string
        }
        Relationships: []
      }
      fila_itens: {
        Row: {
          atualizado_em: string
          avisos: string[]
          contato_id: string
          criado_em: string
          dia: string
          envio_id: string | null
          erro: string | null
          id: string
          inscricao_id: string
          liberado: boolean
          marcado: boolean
          passo_id: string
          sequencia_id: string
          status: string
        }
        Insert: {
          atualizado_em?: string
          avisos?: string[]
          contato_id: string
          criado_em?: string
          dia: string
          envio_id?: string | null
          erro?: string | null
          id?: string
          inscricao_id: string
          liberado?: boolean
          marcado?: boolean
          passo_id: string
          sequencia_id: string
          status?: string
        }
        Update: {
          atualizado_em?: string
          avisos?: string[]
          contato_id?: string
          criado_em?: string
          dia?: string
          envio_id?: string | null
          erro?: string | null
          id?: string
          inscricao_id?: string
          liberado?: boolean
          marcado?: boolean
          passo_id?: string
          sequencia_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "fila_itens_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "contatos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fila_itens_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "vw_contatos_lista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fila_itens_envio_id_fkey"
            columns: ["envio_id"]
            isOneToOne: false
            referencedRelation: "envios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fila_itens_inscricao_id_fkey"
            columns: ["inscricao_id"]
            isOneToOne: false
            referencedRelation: "inscricoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fila_itens_inscricao_id_fkey"
            columns: ["inscricao_id"]
            isOneToOne: false
            referencedRelation: "vw_fila_envios"
            referencedColumns: ["inscricao_id"]
          },
          {
            foreignKeyName: "fila_itens_passo_id_fkey"
            columns: ["passo_id"]
            isOneToOne: false
            referencedRelation: "sequencia_passos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fila_itens_sequencia_id_fkey"
            columns: ["sequencia_id"]
            isOneToOne: false
            referencedRelation: "sequencias"
            referencedColumns: ["id"]
          },
        ]
      }
      fila_liberacoes: {
        Row: {
          desfeita_em: string | null
          dia: string
          id: string
          itens: number
          liberada_em: string
          liberada_por: string | null
        }
        Insert: {
          desfeita_em?: string | null
          dia: string
          id?: string
          itens?: number
          liberada_em?: string
          liberada_por?: string | null
        }
        Update: {
          desfeita_em?: string | null
          dia?: string
          id?: string
          itens?: number
          liberada_em?: string
          liberada_por?: string | null
        }
        Relationships: []
      }
      formularios_site: {
        Row: {
          campanha: string | null
          contato_id: string | null
          id: string
          pagina: string | null
          payload: Json
          recebido_em: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
        }
        Insert: {
          campanha?: string | null
          contato_id?: string | null
          id?: string
          pagina?: string | null
          payload: Json
          recebido_em?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Update: {
          campanha?: string | null
          contato_id?: string | null
          id?: string
          pagina?: string | null
          payload?: Json
          recebido_em?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "formularios_site_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "contatos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "formularios_site_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "vw_contatos_lista"
            referencedColumns: ["id"]
          },
        ]
      }
      funil_acessos: {
        Row: {
          criado_em: string
          funil_id: string
          nivel: string
          user_id: string
        }
        Insert: {
          criado_em?: string
          funil_id: string
          nivel?: string
          user_id: string
        }
        Update: {
          criado_em?: string
          funil_id?: string
          nivel?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "funil_acessos_funil_id_fkey"
            columns: ["funil_id"]
            isOneToOne: false
            referencedRelation: "funis"
            referencedColumns: ["id"]
          },
        ]
      }
      funil_etapas: {
        Row: {
          ativa: boolean
          atualizado_em: string
          criado_em: string
          dias_limite: number | null
          funil_id: string
          id: string
          natureza: string
          nome: string
          ordem: number
          pede_tarefa: boolean
        }
        Insert: {
          ativa?: boolean
          atualizado_em?: string
          criado_em?: string
          dias_limite?: number | null
          funil_id: string
          id?: string
          natureza: string
          nome: string
          ordem: number
          pede_tarefa?: boolean
        }
        Update: {
          ativa?: boolean
          atualizado_em?: string
          criado_em?: string
          dias_limite?: number | null
          funil_id?: string
          id?: string
          natureza?: string
          nome?: string
          ordem?: number
          pede_tarefa?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "funil_etapas_funil_id_fkey"
            columns: ["funil_id"]
            isOneToOne: false
            referencedRelation: "funis"
            referencedColumns: ["id"]
          },
        ]
      }
      funis: {
        Row: {
          ativo: boolean
          atualizado_em: string
          criado_em: string
          descricao: string | null
          dono_id: string | null
          id: string
          nome: string
          ordem: number
          so_proprios_negocios: boolean
          visibilidade: string
        }
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          descricao?: string | null
          dono_id?: string | null
          id?: string
          nome: string
          ordem?: number
          so_proprios_negocios?: boolean
          visibilidade?: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          descricao?: string | null
          dono_id?: string | null
          id?: string
          nome?: string
          ordem?: number
          so_proprios_negocios?: boolean
          visibilidade?: string
        }
        Relationships: []
      }
      google_tarefas_fila: {
        Row: {
          atividade_id: string
          criado_em: string
          tentativas: number
          ultimo_erro: string | null
        }
        Insert: {
          atividade_id: string
          criado_em?: string
          tentativas?: number
          ultimo_erro?: string | null
        }
        Update: {
          atividade_id?: string
          criado_em?: string
          tentativas?: number
          ultimo_erro?: string | null
        }
        Relationships: []
      }
      inscricoes: {
        Row: {
          contato_id: string
          encerrado_em: string | null
          gmail_thread_id: string | null
          id: string
          inscrito_em: string
          motivo_encerramento: string | null
          passo_atual: number
          proximo_envio_em: string | null
          sequencia_id: string
          status: string
          token_descadastro: string
          ultimo_message_id: string | null
        }
        Insert: {
          contato_id: string
          encerrado_em?: string | null
          gmail_thread_id?: string | null
          id?: string
          inscrito_em?: string
          motivo_encerramento?: string | null
          passo_atual?: number
          proximo_envio_em?: string | null
          sequencia_id: string
          status?: string
          token_descadastro?: string
          ultimo_message_id?: string | null
        }
        Update: {
          contato_id?: string
          encerrado_em?: string | null
          gmail_thread_id?: string | null
          id?: string
          inscrito_em?: string
          motivo_encerramento?: string | null
          passo_atual?: number
          proximo_envio_em?: string | null
          sequencia_id?: string
          status?: string
          token_descadastro?: string
          ultimo_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inscricoes_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "contatos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscricoes_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "vw_contatos_lista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscricoes_sequencia_id_fkey"
            columns: ["sequencia_id"]
            isOneToOne: false
            referencedRelation: "sequencias"
            referencedColumns: ["id"]
          },
        ]
      }
      linha_politica: {
        Row: {
          adesao_padrao_pct: number
          atualizado_em: string
          comissao_por_revenda: number
          comissao_tpv_pct: number
          desconto_max_unico: number
          devolucao_meses: number
          devolucao_pct_fatura: number
          escala_tpv_mensal: number
          linha_negocio_id: string
          pct_splitado_padrao: number
          piloto_dias: number
          piloto_tpv_acumulado: number
          rampa_padrao_meses: number
        }
        Insert: {
          adesao_padrao_pct?: number
          atualizado_em?: string
          comissao_por_revenda?: number
          comissao_tpv_pct?: number
          desconto_max_unico?: number
          devolucao_meses?: number
          devolucao_pct_fatura?: number
          escala_tpv_mensal?: number
          linha_negocio_id: string
          pct_splitado_padrao?: number
          piloto_dias?: number
          piloto_tpv_acumulado?: number
          rampa_padrao_meses?: number
        }
        Update: {
          adesao_padrao_pct?: number
          atualizado_em?: string
          comissao_por_revenda?: number
          comissao_tpv_pct?: number
          desconto_max_unico?: number
          devolucao_meses?: number
          devolucao_pct_fatura?: number
          escala_tpv_mensal?: number
          linha_negocio_id?: string
          pct_splitado_padrao?: number
          piloto_dias?: number
          piloto_tpv_acumulado?: number
          rampa_padrao_meses?: number
        }
        Relationships: [
          {
            foreignKeyName: "linha_politica_linha_negocio_id_fkey"
            columns: ["linha_negocio_id"]
            isOneToOne: true
            referencedRelation: "linhas_negocio"
            referencedColumns: ["id"]
          },
        ]
      }
      linhas_negocio: {
        Row: {
          ativo: boolean
          atualizado_em: string
          calculo: string
          criado_em: string
          id: string
          nome: string
          ordem: number
          proximos_passos: string[]
        }
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          calculo?: string
          criado_em?: string
          id?: string
          nome: string
          ordem?: number
          proximos_passos?: string[]
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          calculo?: string
          criado_em?: string
          id?: string
          nome?: string
          ordem?: number
          proximos_passos?: string[]
        }
        Relationships: []
      }
      lista_contatos_manuais: {
        Row: {
          contato_id: string
          criado_em: string
          lista_id: string
          motivo: string | null
          tipo: string
        }
        Insert: {
          contato_id: string
          criado_em?: string
          lista_id: string
          motivo?: string | null
          tipo: string
        }
        Update: {
          contato_id?: string
          criado_em?: string
          lista_id?: string
          motivo?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "lista_contatos_manuais_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "contatos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lista_contatos_manuais_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "vw_contatos_lista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lista_contatos_manuais_lista_id_fkey"
            columns: ["lista_id"]
            isOneToOne: false
            referencedRelation: "listas"
            referencedColumns: ["id"]
          },
        ]
      }
      listas: {
        Row: {
          ativa: boolean
          atualizado_em: string
          criado_em: string
          id: string
          inativada_em: string | null
          inativada_por: string | null
          lotes: string[]
          nome: string
          qualidades: string[]
          score_minimo: number | null
          segmentos: string[]
          teste: boolean
        }
        Insert: {
          ativa?: boolean
          atualizado_em?: string
          criado_em?: string
          id?: string
          inativada_em?: string | null
          inativada_por?: string | null
          lotes?: string[]
          nome: string
          qualidades?: string[]
          score_minimo?: number | null
          segmentos?: string[]
          teste?: boolean
        }
        Update: {
          ativa?: boolean
          atualizado_em?: string
          criado_em?: string
          id?: string
          inativada_em?: string | null
          inativada_por?: string | null
          lotes?: string[]
          nome?: string
          qualidades?: string[]
          score_minimo?: number | null
          segmentos?: string[]
          teste?: boolean
        }
        Relationships: []
      }
      membros: {
        Row: {
          criado_em: string
          email: string
          nome: string | null
          papel: string
          perfil_id: string | null
          super_admin: boolean
          user_id: string
        }
        Insert: {
          criado_em?: string
          email: string
          nome?: string | null
          papel?: string
          perfil_id?: string | null
          super_admin?: boolean
          user_id: string
        }
        Update: {
          criado_em?: string
          email?: string
          nome?: string | null
          papel?: string
          perfil_id?: string | null
          super_admin?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membros_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      motivos_perda: {
        Row: {
          ativo: boolean
          atualizado_em: string
          criado_em: string
          exige_observacao: boolean
          id: string
          nome: string
          ordem: number
        }
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          exige_observacao?: boolean
          id?: string
          nome: string
          ordem?: number
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          exige_observacao?: boolean
          id?: string
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      motor_execucoes: {
        Row: {
          enviados: number
          erros: number
          id: string
          iniciada_em: string
          observacao: string | null
          respostas: number
          terminada_em: string | null
        }
        Insert: {
          enviados?: number
          erros?: number
          id?: string
          iniciada_em?: string
          observacao?: string | null
          respostas?: number
          terminada_em?: string | null
        }
        Update: {
          enviados?: number
          erros?: number
          id?: string
          iniciada_em?: string
          observacao?: string | null
          respostas?: number
          terminada_em?: string | null
        }
        Relationships: []
      }
      negocio_anexos: {
        Row: {
          caminho: string
          campo_id: string
          enviado_em: string
          enviado_por: string | null
          id: string
          negocio_id: string
          nome: string
          origem: string
          tamanho: number
          tipo_mime: string | null
        }
        Insert: {
          caminho: string
          campo_id: string
          enviado_em?: string
          enviado_por?: string | null
          id?: string
          negocio_id: string
          nome: string
          origem?: string
          tamanho: number
          tipo_mime?: string | null
        }
        Update: {
          caminho?: string
          campo_id?: string
          enviado_em?: string
          enviado_por?: string | null
          id?: string
          negocio_id?: string
          nome?: string
          origem?: string
          tamanho?: number
          tipo_mime?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "negocio_anexos_campo_id_fkey"
            columns: ["campo_id"]
            isOneToOne: false
            referencedRelation: "etapa_campos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocio_anexos_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocio_anexos_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "vw_negocios_lista"
            referencedColumns: ["id"]
          },
        ]
      }
      negocio_cobrancas: {
        Row: {
          criado_em: string
          descricao: string | null
          faixa: string
          forma: string
          frequencia: string
          id: string
          negocio_produto_id: string
          ordem: number
          produto_cobranca_id: string | null
          quantidade: number | null
          unidade: string | null
          valor: number
          volume_mensal_estimado: number | null
        }
        Insert: {
          criado_em?: string
          descricao?: string | null
          faixa?: string
          forma: string
          frequencia: string
          id?: string
          negocio_produto_id: string
          ordem?: number
          produto_cobranca_id?: string | null
          quantidade?: number | null
          unidade?: string | null
          valor?: number
          volume_mensal_estimado?: number | null
        }
        Update: {
          criado_em?: string
          descricao?: string | null
          faixa?: string
          forma?: string
          frequencia?: string
          id?: string
          negocio_produto_id?: string
          ordem?: number
          produto_cobranca_id?: string | null
          quantidade?: number | null
          unidade?: string | null
          valor?: number
          volume_mensal_estimado?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "negocio_cobrancas_negocio_produto_id_fkey"
            columns: ["negocio_produto_id"]
            isOneToOne: false
            referencedRelation: "negocio_produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocio_cobrancas_produto_cobranca_id_fkey"
            columns: ["produto_cobranca_id"]
            isOneToOne: false
            referencedRelation: "produto_cobrancas"
            referencedColumns: ["id"]
          },
        ]
      }
      negocio_historico: {
        Row: {
          em: string
          etapa_de: string | null
          etapa_para: string
          id: string
          negocio_id: string
          origem: string
          por: string | null
        }
        Insert: {
          em?: string
          etapa_de?: string | null
          etapa_para: string
          id?: string
          negocio_id: string
          origem?: string
          por?: string | null
        }
        Update: {
          em?: string
          etapa_de?: string | null
          etapa_para?: string
          id?: string
          negocio_id?: string
          origem?: string
          por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "negocio_historico_etapa_de_fkey"
            columns: ["etapa_de"]
            isOneToOne: false
            referencedRelation: "funil_etapas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocio_historico_etapa_para_fkey"
            columns: ["etapa_para"]
            isOneToOne: false
            referencedRelation: "funil_etapas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocio_historico_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocio_historico_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "vw_negocios_lista"
            referencedColumns: ["id"]
          },
        ]
      }
      negocio_premissas: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          meses_rampa: number | null
          negocio_id: string
          observacao: string | null
          origem: string
          pct_adesao: number | null
          pct_splitado: number | null
          revendas_carteira: number | null
          ticket_medio_mensal: number | null
        }
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          meses_rampa?: number | null
          negocio_id: string
          observacao?: string | null
          origem?: string
          pct_adesao?: number | null
          pct_splitado?: number | null
          revendas_carteira?: number | null
          ticket_medio_mensal?: number | null
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          meses_rampa?: number | null
          negocio_id?: string
          observacao?: string | null
          origem?: string
          pct_adesao?: number | null
          pct_splitado?: number | null
          revendas_carteira?: number | null
          ticket_medio_mensal?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "negocio_premissas_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: true
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocio_premissas_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: true
            referencedRelation: "vw_negocios_lista"
            referencedColumns: ["id"]
          },
        ]
      }
      negocio_produtos: {
        Row: {
          criado_em: string
          id: string
          negocio_id: string
          produto_id: string
          quantidade: number
          valor_mensal: number
          valor_setup: number
        }
        Insert: {
          criado_em?: string
          id?: string
          negocio_id: string
          produto_id: string
          quantidade?: number
          valor_mensal?: number
          valor_setup?: number
        }
        Update: {
          criado_em?: string
          id?: string
          negocio_id?: string
          produto_id?: string
          quantidade?: number
          valor_mensal?: number
          valor_setup?: number
        }
        Relationships: [
          {
            foreignKeyName: "negocio_produtos_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocio_produtos_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "vw_negocios_lista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocio_produtos_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
        ]
      }
      negocio_valores: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          campo_id: string
          negocio_id: string
          valor_bool: boolean | null
          valor_data: string | null
          valor_data_hora: string | null
          valor_lista: string[] | null
          valor_numero: number | null
          valor_texto: string | null
        }
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          campo_id: string
          negocio_id: string
          valor_bool?: boolean | null
          valor_data?: string | null
          valor_data_hora?: string | null
          valor_lista?: string[] | null
          valor_numero?: number | null
          valor_texto?: string | null
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          campo_id?: string
          negocio_id?: string
          valor_bool?: boolean | null
          valor_data?: string | null
          valor_data_hora?: string | null
          valor_lista?: string[] | null
          valor_numero?: number | null
          valor_texto?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "negocio_valores_campo_id_fkey"
            columns: ["campo_id"]
            isOneToOne: false
            referencedRelation: "etapa_campos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocio_valores_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocio_valores_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "vw_negocios_lista"
            referencedColumns: ["id"]
          },
        ]
      }
      negocios: {
        Row: {
          atualizado_em: string
          contato_id: string | null
          criado_em: string
          criado_por: string | null
          empresa_id: string | null
          etapa_desde: string
          etapa_id: string
          fechado_em: string | null
          funil_id: string
          id: string
          motivo_perda_id: string | null
          motivo_perda_obs: string | null
          origem: string
          previsao_fechamento: string | null
          rap: number
          rap_adquirente: number
          rap_alertas: string[]
          rap_calculo: string
          rap_cliente: number
          responsavel_id: string | null
          titulo: string
          valor_anual: number
          valor_mensal: number
          valor_setup: number
        }
        Insert: {
          atualizado_em?: string
          contato_id?: string | null
          criado_em?: string
          criado_por?: string | null
          empresa_id?: string | null
          etapa_desde?: string
          etapa_id: string
          fechado_em?: string | null
          funil_id: string
          id?: string
          motivo_perda_id?: string | null
          motivo_perda_obs?: string | null
          origem?: string
          previsao_fechamento?: string | null
          rap?: number
          rap_adquirente?: number
          rap_alertas?: string[]
          rap_calculo?: string
          rap_cliente?: number
          responsavel_id?: string | null
          titulo: string
          valor_anual?: number
          valor_mensal?: number
          valor_setup?: number
        }
        Update: {
          atualizado_em?: string
          contato_id?: string | null
          criado_em?: string
          criado_por?: string | null
          empresa_id?: string | null
          etapa_desde?: string
          etapa_id?: string
          fechado_em?: string | null
          funil_id?: string
          id?: string
          motivo_perda_id?: string | null
          motivo_perda_obs?: string | null
          origem?: string
          previsao_fechamento?: string | null
          rap?: number
          rap_adquirente?: number
          rap_alertas?: string[]
          rap_calculo?: string
          rap_cliente?: number
          responsavel_id?: string | null
          titulo?: string
          valor_anual?: number
          valor_mensal?: number
          valor_setup?: number
        }
        Relationships: [
          {
            foreignKeyName: "negocios_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "contatos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "vw_contatos_lista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_empresas_lista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_etapa_id_fkey"
            columns: ["etapa_id"]
            isOneToOne: false
            referencedRelation: "funil_etapas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_funil_id_fkey"
            columns: ["funil_id"]
            isOneToOne: false
            referencedRelation: "funis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_motivo_perda_id_fkey"
            columns: ["motivo_perda_id"]
            isOneToOne: false
            referencedRelation: "motivos_perda"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "membros"
            referencedColumns: ["user_id"]
          },
        ]
      }
      pedidos_conexao_gmail: {
        Row: {
          criado_em: string
          expira_em: string
          id: string
          incluir_tarefas: boolean
          retorno_para: string | null
          usado_em: string | null
          user_id: string
        }
        Insert: {
          criado_em?: string
          expira_em?: string
          id?: string
          incluir_tarefas?: boolean
          retorno_para?: string | null
          usado_em?: string | null
          user_id: string
        }
        Update: {
          criado_em?: string
          expira_em?: string
          id?: string
          incluir_tarefas?: boolean
          retorno_para?: string | null
          usado_em?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pedidos_conexao_gmail_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "membros"
            referencedColumns: ["user_id"]
          },
        ]
      }
      perfil_permissoes: {
        Row: {
          area: string
          nivel: string
          perfil_id: string
        }
        Insert: {
          area: string
          nivel?: string
          perfil_id: string
        }
        Update: {
          area?: string
          nivel?: string
          perfil_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "perfil_permissoes_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      perfis: {
        Row: {
          aprovar_propostas: boolean
          ativo: boolean
          atualizado_em: string
          criado_em: string
          descricao: string | null
          id: string
          nome: string
        }
        Insert: {
          aprovar_propostas?: boolean
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          descricao?: string | null
          id?: string
          nome: string
        }
        Update: {
          aprovar_propostas?: boolean
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          descricao?: string | null
          id?: string
          nome?: string
        }
        Relationships: []
      }
      produto_cobrancas: {
        Row: {
          ativo: boolean
          atualizado_em: string
          criado_em: string
          descricao: string | null
          faixa: string
          forma: string
          frequencia: string
          id: string
          ordem: number
          produto_id: string
          unidade: string | null
          valor: number
        }
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          descricao?: string | null
          faixa?: string
          forma: string
          frequencia: string
          id?: string
          ordem?: number
          produto_id: string
          unidade?: string | null
          valor?: number
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          descricao?: string | null
          faixa?: string
          forma?: string
          frequencia?: string
          id?: string
          ordem?: number
          produto_id?: string
          unidade?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "produto_cobrancas_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
        ]
      }
      produtos: {
        Row: {
          anexo_caminho: string | null
          anexo_nome: string | null
          ativo: boolean
          atualizado_em: string
          condicoes_padrao: string | null
          criado_em: string
          descricao: string | null
          id: string
          imagem_caminho: string | null
          incluso: string[]
          linha_negocio_id: string | null
          nome: string
          ordem: number
          papel: string | null
          texto_proposta: string | null
          valor_mensal: number
          valor_setup: number
        }
        Insert: {
          anexo_caminho?: string | null
          anexo_nome?: string | null
          ativo?: boolean
          atualizado_em?: string
          condicoes_padrao?: string | null
          criado_em?: string
          descricao?: string | null
          id?: string
          imagem_caminho?: string | null
          incluso?: string[]
          linha_negocio_id?: string | null
          nome: string
          ordem?: number
          papel?: string | null
          texto_proposta?: string | null
          valor_mensal?: number
          valor_setup?: number
        }
        Update: {
          anexo_caminho?: string | null
          anexo_nome?: string | null
          ativo?: boolean
          atualizado_em?: string
          condicoes_padrao?: string | null
          criado_em?: string
          descricao?: string | null
          id?: string
          imagem_caminho?: string | null
          incluso?: string[]
          linha_negocio_id?: string | null
          nome?: string
          ordem?: number
          papel?: string | null
          texto_proposta?: string | null
          valor_mensal?: number
          valor_setup?: number
        }
        Relationships: [
          {
            foreignKeyName: "produtos_linha_negocio_id_fkey"
            columns: ["linha_negocio_id"]
            isOneToOne: false
            referencedRelation: "linhas_negocio"
            referencedColumns: ["id"]
          },
        ]
      }
      proposta_cobrancas: {
        Row: {
          descricao: string | null
          faixa: string
          forma: string
          frequencia: string
          id: string
          ordem: number
          proposta_item_id: string
          quantidade: number | null
          unidade: string | null
          valor: number
          volume_mensal_estimado: number | null
        }
        Insert: {
          descricao?: string | null
          faixa?: string
          forma: string
          frequencia: string
          id?: string
          ordem?: number
          proposta_item_id: string
          quantidade?: number | null
          unidade?: string | null
          valor?: number
          volume_mensal_estimado?: number | null
        }
        Update: {
          descricao?: string | null
          faixa?: string
          forma?: string
          frequencia?: string
          id?: string
          ordem?: number
          proposta_item_id?: string
          quantidade?: number | null
          unidade?: string | null
          valor?: number
          volume_mensal_estimado?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "proposta_cobrancas_proposta_item_id_fkey"
            columns: ["proposta_item_id"]
            isOneToOne: false
            referencedRelation: "proposta_itens"
            referencedColumns: ["id"]
          },
        ]
      }
      proposta_itens: {
        Row: {
          condicoes: string | null
          descricao: string | null
          id: string
          imagem_caminho: string | null
          incluso: string[]
          linha_negocio_id: string | null
          linha_nome: string | null
          nome: string
          ordem: number
          produto_id: string | null
          proposta_id: string
          quantidade: number
          texto_proposta: string | null
        }
        Insert: {
          condicoes?: string | null
          descricao?: string | null
          id?: string
          imagem_caminho?: string | null
          incluso?: string[]
          linha_negocio_id?: string | null
          linha_nome?: string | null
          nome: string
          ordem?: number
          produto_id?: string | null
          proposta_id: string
          quantidade?: number
          texto_proposta?: string | null
        }
        Update: {
          condicoes?: string | null
          descricao?: string | null
          id?: string
          imagem_caminho?: string | null
          incluso?: string[]
          linha_negocio_id?: string | null
          linha_nome?: string | null
          nome?: string
          ordem?: number
          produto_id?: string | null
          proposta_id?: string
          quantidade?: number
          texto_proposta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "proposta_itens_linha_negocio_id_fkey"
            columns: ["linha_negocio_id"]
            isOneToOne: false
            referencedRelation: "linhas_negocio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proposta_itens_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proposta_itens_proposta_id_fkey"
            columns: ["proposta_id"]
            isOneToOne: false
            referencedRelation: "propostas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proposta_itens_proposta_id_fkey"
            columns: ["proposta_id"]
            isOneToOne: false
            referencedRelation: "vw_propostas_lista"
            referencedColumns: ["id"]
          },
        ]
      }
      propostas: {
        Row: {
          alertas_politica: string[]
          ano: number
          aprovado_em: string | null
          aprovado_por: string | null
          atualizado_em: string
          cliente_nome: string | null
          comentario_aprovacao: string | null
          condicoes_gerais: string | null
          contato_email: string | null
          contato_nome: string | null
          criado_em: string
          criado_por: string | null
          desfecho_em: string | null
          desfecho_por: string | null
          enviado_aprovacao_em: string | null
          enviado_em: string | null
          enviado_por: string | null
          formato: string
          id: string
          negocio_id: string
          numero: string
          observacoes: string | null
          pdf_caminho: string | null
          proposta_anterior_id: string | null
          rap: number
          sequencial: number
          status: string
          titulo: string
          total_anual: number
          total_mensal: number
          total_unico: number
          validade: string | null
          versao: number
        }
        Insert: {
          alertas_politica?: string[]
          ano: number
          aprovado_em?: string | null
          aprovado_por?: string | null
          atualizado_em?: string
          cliente_nome?: string | null
          comentario_aprovacao?: string | null
          condicoes_gerais?: string | null
          contato_email?: string | null
          contato_nome?: string | null
          criado_em?: string
          criado_por?: string | null
          desfecho_em?: string | null
          desfecho_por?: string | null
          enviado_aprovacao_em?: string | null
          enviado_em?: string | null
          enviado_por?: string | null
          formato?: string
          id?: string
          negocio_id: string
          numero: string
          observacoes?: string | null
          pdf_caminho?: string | null
          proposta_anterior_id?: string | null
          rap?: number
          sequencial: number
          status?: string
          titulo: string
          total_anual?: number
          total_mensal?: number
          total_unico?: number
          validade?: string | null
          versao?: number
        }
        Update: {
          alertas_politica?: string[]
          ano?: number
          aprovado_em?: string | null
          aprovado_por?: string | null
          atualizado_em?: string
          cliente_nome?: string | null
          comentario_aprovacao?: string | null
          condicoes_gerais?: string | null
          contato_email?: string | null
          contato_nome?: string | null
          criado_em?: string
          criado_por?: string | null
          desfecho_em?: string | null
          desfecho_por?: string | null
          enviado_aprovacao_em?: string | null
          enviado_em?: string | null
          enviado_por?: string | null
          formato?: string
          id?: string
          negocio_id?: string
          numero?: string
          observacoes?: string | null
          pdf_caminho?: string | null
          proposta_anterior_id?: string | null
          rap?: number
          sequencial?: number
          status?: string
          titulo?: string
          total_anual?: number
          total_mensal?: number
          total_unico?: number
          validade?: string | null
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "propostas_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "propostas_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "vw_negocios_lista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "propostas_proposta_anterior_id_fkey"
            columns: ["proposta_anterior_id"]
            isOneToOne: false
            referencedRelation: "propostas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "propostas_proposta_anterior_id_fkey"
            columns: ["proposta_anterior_id"]
            isOneToOne: false
            referencedRelation: "vw_propostas_lista"
            referencedColumns: ["id"]
          },
        ]
      }
      propostas_numeracao: {
        Row: {
          ano: number
          ultimo: number
        }
        Insert: {
          ano: number
          ultimo?: number
        }
        Update: {
          ano?: number
          ultimo?: number
        }
        Relationships: []
      }
      recado_dispensas: {
        Row: {
          dispensado_em: string
          recado_id: string
          user_id: string
        }
        Insert: {
          dispensado_em?: string
          recado_id: string
          user_id: string
        }
        Update: {
          dispensado_em?: string
          recado_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recado_dispensas_recado_id_fkey"
            columns: ["recado_id"]
            isOneToOne: false
            referencedRelation: "recados"
            referencedColumns: ["id"]
          },
        ]
      }
      recados: {
        Row: {
          ativo: boolean
          atualizado_em: string
          criado_em: string
          criado_por: string | null
          fim_em: string | null
          fixado: boolean
          id: string
          inicio_em: string
          link: string | null
          texto: string | null
          titulo: string
          tom: string
        }
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          fim_em?: string | null
          fixado?: boolean
          id?: string
          inicio_em?: string
          link?: string | null
          texto?: string | null
          titulo: string
          tom?: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          fim_em?: string | null
          fixado?: boolean
          id?: string
          inicio_em?: string
          link?: string | null
          texto?: string | null
          titulo?: string
          tom?: string
        }
        Relationships: []
      }
      sequencia_passos: {
        Row: {
          acao: string
          assunto: string
          corpo: string
          criado_em: string
          espera_dias: number
          gatilho: string
          id: string
          ordem: number
          sequencia_id: string
          tipo_envio: string
        }
        Insert: {
          acao?: string
          assunto: string
          corpo: string
          criado_em?: string
          espera_dias?: number
          gatilho?: string
          id?: string
          ordem: number
          sequencia_id: string
          tipo_envio?: string
        }
        Update: {
          acao?: string
          assunto?: string
          corpo?: string
          criado_em?: string
          espera_dias?: number
          gatilho?: string
          id?: string
          ordem?: number
          sequencia_id?: string
          tipo_envio?: string
        }
        Relationships: [
          {
            foreignKeyName: "sequencia_passos_sequencia_id_fkey"
            columns: ["sequencia_id"]
            isOneToOne: false
            referencedRelation: "sequencias"
            referencedColumns: ["id"]
          },
        ]
      }
      sequencias: {
        Row: {
          atualizado_em: string
          conta_envio_id: string | null
          criado_em: string
          descricao: string | null
          fuso: string
          id: string
          janela_fim: string
          janela_inicio: string
          lista_id: string | null
          nome: string
          somente_dias_uteis: boolean
          status: string
        }
        Insert: {
          atualizado_em?: string
          conta_envio_id?: string | null
          criado_em?: string
          descricao?: string | null
          fuso?: string
          id?: string
          janela_fim?: string
          janela_inicio?: string
          lista_id?: string | null
          nome: string
          somente_dias_uteis?: boolean
          status?: string
        }
        Update: {
          atualizado_em?: string
          conta_envio_id?: string | null
          criado_em?: string
          descricao?: string | null
          fuso?: string
          id?: string
          janela_fim?: string
          janela_inicio?: string
          lista_id?: string | null
          nome?: string
          somente_dias_uteis?: boolean
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "sequencias_conta_envio_id_fkey"
            columns: ["conta_envio_id"]
            isOneToOne: false
            referencedRelation: "contas_envio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sequencias_conta_envio_id_fkey"
            columns: ["conta_envio_id"]
            isOneToOne: false
            referencedRelation: "vw_google_tarefas_status"
            referencedColumns: ["conta_id"]
          },
          {
            foreignKeyName: "sequencias_lista_id_fkey"
            columns: ["lista_id"]
            isOneToOne: false
            referencedRelation: "listas"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_tipos: {
        Row: {
          ativo: boolean
          chave: string
          cor: string
          criado_em: string
          criado_por: string | null
          icone: string
          id: string
          nome: string
          ordem: number
          sistema: boolean
        }
        Insert: {
          ativo?: boolean
          chave: string
          cor?: string
          criado_em?: string
          criado_por?: string | null
          icone?: string
          id?: string
          nome: string
          ordem?: number
          sistema?: boolean
        }
        Update: {
          ativo?: boolean
          chave?: string
          cor?: string
          criado_em?: string
          criado_por?: string | null
          icone?: string
          id?: string
          nome?: string
          ordem?: number
          sistema?: boolean
        }
        Relationships: []
      }
    }
    Views: {
      vw_midia_pautas: {
        Row: {
          alcance: number | null
          ativo: boolean | null
          atrasada: boolean | null
          atualizado_em: string | null
          atualizado_via: string | null
          canal_cor: string | null
          canal_id: string | null
          canal_nome: string | null
          checklist_feito: string[] | null
          checklist_ok: number | null
          checklist_total: number | null
          comentarios: number | null
          compartilhamentos: number | null
          conversas: number | null
          criado_em: string | null
          criado_por: string | null
          criado_via: string | null
          curtidas: number | null
          dia: string | null
          etapa: string | null
          fora_do_rodizio: boolean | null
          formato: string | null
          id: string | null
          legenda: string | null
          link_arquivos: string | null
          link_publicado: string | null
          metricas_em: string | null
          pilar_anterior: string | null
          pilar_cor: string | null
          pilar_id: string | null
          pilar_nome: string | null
          publicado_em: string | null
          publicar_em: string | null
          responsavel_id: string | null
          responsavel_nome: string | null
          roteiro: string | null
          salvamentos: number | null
          seguidores: number | null
          semana: string | null
          titulo: string | null
        }
        Relationships: []
      }
      vw_atividade_google: {
        Row: {
          atividade_id: string | null
          erro: string | null
          erro_em: string | null
          sincronizada: boolean | null
          sincronizado_em: string | null
        }
        Insert: {
          atividade_id?: string | null
          erro?: string | null
          erro_em?: string | null
          sincronizada?: never
          sincronizado_em?: string | null
        }
        Update: {
          atividade_id?: string | null
          erro?: string | null
          erro_em?: string | null
          sincronizada?: never
          sincronizado_em?: string | null
        }
        Relationships: []
      }
      vw_contatos_lista: {
        Row: {
          atualizado_em: string | null
          cargo: string | null
          cidade: string | null
          criado_em: string | null
          descadastrado: boolean | null
          descadastrado_em: string | null
          email: string | null
          empresa: string | null
          empresa_id: string | null
          id: string | null
          nome: string | null
          nome_completo: string | null
          origem_consentimento: string | null
          papel: string | null
          qualidade_email: string | null
          sobrenome: string | null
          telefone: string | null
          uf: string | null
          ultima_inscricao_em: string | null
          ultima_inscricao_sequencia: string | null
          ultima_inscricao_status: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contatos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contatos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_empresas_lista"
            referencedColumns: ["id"]
          },
        ]
      }
      vw_empresas_lista: {
        Row: {
          atualizado_em: string | null
          cidade: string | null
          cnpj: string | null
          criado_em: string | null
          descricao: string | null
          estagio: string | null
          faixa_faturamento: string | null
          id: string | null
          logo_path: string | null
          lote: string | null
          lote_grupo: string | null
          nome: string | null
          qtd_contatos: number | null
          grupo: string | null
          instagram: string | null
          score_total: number | null
          whatsapp: string | null
          segmento: string | null
          segmentos: string[] | null
          site: string | null
          uf: string | null
          ultima_atividade_em: string | null
        }
        Insert: {
          atualizado_em?: string | null
          cidade?: string | null
          cnpj?: string | null
          criado_em?: string | null
          descricao?: string | null
          estagio?: string | null
          faixa_faturamento?: string | null
          id?: string | null
          logo_path?: string | null
          lote?: string | null
          lote_grupo?: never
          nome?: string | null
          qtd_contatos?: never
          grupo?: string | null
          instagram?: string | null
          score_total?: number | null
          whatsapp?: string | null
          segmento?: string | null
          site?: string | null
          uf?: string | null
          ultima_atividade_em?: never
        }
        Update: {
          atualizado_em?: string | null
          cidade?: string | null
          cnpj?: string | null
          criado_em?: string | null
          descricao?: string | null
          estagio?: string | null
          faixa_faturamento?: string | null
          id?: string | null
          logo_path?: string | null
          lote?: string | null
          lote_grupo?: never
          nome?: string | null
          qtd_contatos?: never
          grupo?: string | null
          instagram?: string | null
          score_total?: number | null
          whatsapp?: string | null
          segmento?: string | null
          site?: string | null
          uf?: string | null
          ultima_atividade_em?: never
        }
        Relationships: []
      }
      vw_fila_envios: {
        Row: {
          contato_id: string | null
          email: string | null
          empresa: string | null
          inscricao_id: string | null
          nome: string | null
          passo_atual: number | null
          proximo_envio_em: string | null
          sequencia: string | null
          sequencia_id: string | null
          sobrenome: string | null
          status: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inscricoes_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "contatos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscricoes_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "vw_contatos_lista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscricoes_sequencia_id_fkey"
            columns: ["sequencia_id"]
            isOneToOne: false
            referencedRelation: "sequencias"
            referencedColumns: ["id"]
          },
        ]
      }
      vw_fila_hoje: {
        Row: {
          assunto_anterior: string | null
          assunto_etapa: string | null
          avisos: string[] | null
          cargo: string | null
          cidade: string | null
          contato_id: string | null
          corpo_etapa: string | null
          criado_em: string | null
          dia: string | null
          email: string | null
          empresa: string | null
          erro: string | null
          etapa: number | null
          id: string | null
          inscricao_id: string | null
          liberado: boolean | null
          marcado: boolean | null
          nome: string | null
          passo_id: string | null
          qualidade_email: string | null
          sequencia: string | null
          sequencia_id: string | null
          sobrenome: string | null
          status: string | null
          tipo_envio: string | null
          token_descadastro: string | null
          total_etapas: number | null
          uf: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fila_itens_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "contatos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fila_itens_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "vw_contatos_lista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fila_itens_inscricao_id_fkey"
            columns: ["inscricao_id"]
            isOneToOne: false
            referencedRelation: "inscricoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fila_itens_inscricao_id_fkey"
            columns: ["inscricao_id"]
            isOneToOne: false
            referencedRelation: "vw_fila_envios"
            referencedColumns: ["inscricao_id"]
          },
          {
            foreignKeyName: "fila_itens_passo_id_fkey"
            columns: ["passo_id"]
            isOneToOne: false
            referencedRelation: "sequencia_passos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fila_itens_sequencia_id_fkey"
            columns: ["sequencia_id"]
            isOneToOne: false
            referencedRelation: "sequencias"
            referencedColumns: ["id"]
          },
        ]
      }
      vw_google_tarefas_status: {
        Row: {
          abertas: number | null
          abertas_vencidas: number | null
          com_erro: number | null
          conectado: boolean | null
          conta_id: string | null
          email: string | null
          erro: string | null
          lista_criada: boolean | null
          pendentes: number | null
          sincronizadas: number | null
          tem_permissao: boolean | null
          ultima_sincronizacao: string | null
        }
        Insert: {
          abertas?: never
          abertas_vencidas?: never
          com_erro?: never
          conectado?: never
          conta_id?: string | null
          email?: string | null
          erro?: string | null
          lista_criada?: never
          pendentes?: never
          sincronizadas?: never
          tem_permissao?: never
          ultima_sincronizacao?: string | null
        }
        Update: {
          abertas?: never
          abertas_vencidas?: never
          com_erro?: never
          conectado?: never
          conta_id?: string | null
          email?: string | null
          erro?: string | null
          lista_criada?: never
          pendentes?: never
          sincronizadas?: never
          tem_permissao?: never
          ultima_sincronizacao?: string | null
        }
        Relationships: []
      }
      vw_negocio_valores: {
        Row: {
          campo_ativo: boolean | null
          campo_id: string | null
          campo_nome: string | null
          campo_ordem: number | null
          etapa_id: string | null
          etapa_nome: string | null
          etapa_ordem: number | null
          negocio_id: string | null
          tipo: string | null
          valor_bool: boolean | null
          valor_data: string | null
          valor_data_hora: string | null
          valor_exibicao: string | null
          valor_lista: string[] | null
          valor_numero: number | null
          valor_texto: string | null
        }
        Relationships: []
      }
      vw_negocios_atencao: {
        Row: {
          contato_id: string | null
          contato_nome: string | null
          dias_limite: number | null
          dias_na_etapa: number | null
          empresa_id: string | null
          empresa_nome: string | null
          etapa_id: string | null
          etapa_nome: string | null
          funil_id: string | null
          funil_nome: string | null
          motivo: string | null
          negocio_id: string | null
          previsao_fechamento: string | null
          rap: number | null
          responsavel_id: string | null
          responsavel_nome: string | null
          titulo: string | null
        }
        Relationships: []
      }
      vw_negocios_lista: {
        Row: {
          empresa_grupo: string | null
          empresa_instagram: string | null
          empresa_score: number | null
          empresa_whatsapp: string | null
          empresa_cidade: string | null
          empresa_uf: string | null
          empresa_local: string | null
          aberto: boolean | null
          atualizado_em: string | null
          contato_email: string | null
          contato_id: string | null
          contato_nome: string | null
          criado_em: string | null
          dias_limite: number | null
          dias_na_etapa: number | null
          empresa_id: string | null
          empresa_nome: string | null
          etapa_desde: string | null
          etapa_id: string | null
          etapa_nome: string | null
          etapa_ordem: number | null
          fechado_em: string | null
          funil_id: string | null
          funil_nome: string | null
          id: string | null
          motivo_perda_id: string | null
          motivo_perda_nome: string | null
          motivo_perda_obs: string | null
          natureza: string | null
          pede_tarefa: boolean | null
          previsao_fechamento: string | null
          produto_ids: string[] | null
          produtos: string | null
          proxima_tarefa_em: string | null
          proxima_tarefa_id: string | null
          proxima_tarefa_tipo: string | null
          proxima_tarefa_titulo: string | null
          rap: number | null
          rap_adquirente: number | null
          rap_alertas: string[] | null
          rap_calculo: string | null
          rap_cliente: number | null
          responsavel_id: string | null
          responsavel_nome: string | null
          sem_tarefa: boolean | null
          soma_mensal: number | null
          soma_setup: number | null
          tarefas_vencidas: number | null
          titulo: string | null
          valor_anual: number | null
          valor_mensal: number | null
          valor_setup: number | null
        }
        Relationships: [
          {
            foreignKeyName: "negocios_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "contatos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "vw_contatos_lista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_empresas_lista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_etapa_id_fkey"
            columns: ["etapa_id"]
            isOneToOne: false
            referencedRelation: "funil_etapas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_funil_id_fkey"
            columns: ["funil_id"]
            isOneToOne: false
            referencedRelation: "funis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_motivo_perda_id_fkey"
            columns: ["motivo_perda_id"]
            isOneToOne: false
            referencedRelation: "motivos_perda"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "membros"
            referencedColumns: ["user_id"]
          },
        ]
      }
      vw_pontualidade_tarefas: {
        Row: {
          atrasadas: number | null
          mes: string | null
          no_prazo: number | null
          pct_atraso: number | null
          responsavel_id: string | null
          venceram: number | null
        }
        Relationships: [
          {
            foreignKeyName: "atividades_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "membros"
            referencedColumns: ["user_id"]
          },
        ]
      }
      vw_precisa_acao: {
        Row: {
          automatica: boolean | null
          cidade: string | null
          contato_id: string | null
          dados: Json | null
          email: string | null
          empresa: string | null
          etapa: number | null
          gmail_thread_id: string | null
          id: string | null
          nome: string | null
          ocorrido_em: string | null
          sequencia: string | null
          sobrenome: string | null
          trecho: string | null
          uf: string | null
        }
        Relationships: [
          {
            foreignKeyName: "atividades_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "contatos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atividades_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "vw_contatos_lista"
            referencedColumns: ["id"]
          },
        ]
      }
      vw_propostas_lista: {
        Row: {
          aprovado_em: string | null
          aprovado_por: string | null
          aprovado_por_nome: string | null
          cliente_nome: string | null
          comentario_aprovacao: string | null
          contato_id: string | null
          contato_nome: string | null
          criado_em: string | null
          criado_por: string | null
          criado_por_nome: string | null
          desfecho_em: string | null
          empresa_id: string | null
          enviado_aprovacao_em: string | null
          enviado_em: string | null
          formato: string | null
          id: string | null
          negocio_id: string | null
          negocio_titulo: string | null
          numero: string | null
          numero_versao: string | null
          qtd_itens: number | null
          rap: number | null
          status: string | null
          titulo: string | null
          total_anual: number | null
          total_mensal: number | null
          total_unico: number | null
          validade: string | null
          vencida: boolean | null
          versao: number | null
          versao_atual: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "negocios_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "contatos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "vw_contatos_lista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_empresas_lista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "propostas_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "propostas_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "vw_negocios_lista"
            referencedColumns: ["id"]
          },
        ]
      }
      vw_tarefas_abertas: {
        Row: {
          contato_id: string | null
          contato_nome: string | null
          criado_em: string | null
          criado_por: string | null
          descricao: string | null
          empresa_id: string | null
          empresa_nome: string | null
          etapa_id: string | null
          etapa_nome: string | null
          funil_id: string | null
          funil_nome: string | null
          hoje: boolean | null
          id: string | null
          natureza: string | null
          negocio_id: string | null
          negocio_titulo: string | null
          rap: number | null
          responsavel_id: string | null
          responsavel_nome: string | null
          tipo: string | null
          titulo: string | null
          valor_mensal: number | null
          valor_setup: number | null
          vence_em: string | null
          vencida: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "atividades_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atividades_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "vw_negocios_lista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atividades_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "membros"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "negocios_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "contatos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "vw_contatos_lista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_empresas_lista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_etapa_id_fkey"
            columns: ["etapa_id"]
            isOneToOne: false
            referencedRelation: "funil_etapas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negocios_funil_id_fkey"
            columns: ["funil_id"]
            isOneToOne: false
            referencedRelation: "funis"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      midia_planejar: {
        Args: { p_canal: string; p_fim: string; p_inicio: string; p_simular?: boolean }
        Returns: number
      }
      midia_proximo_pilar: {
        Args: { p_antes?: string | null; p_canal: string }
        Returns: string
      }
      midia_ritmo: {
        Args: { p_fim: string; p_inicio: string }
        Returns: {
          canal_id: string
          canal_nome: string
          falta: number
          formato: string
          meta: number
          previstas: number
          publicadas: number
          semana: string
        }[]
      }
      importar_raspagem: {
        Args: { p_itens: string[]; p_raspagem: string }
        Returns: number
      }
      adicionar_produto_proposta: {
        Args: { p_produto: string; p_proposta: string; p_quantidade?: number }
        Returns: string
      }
      alertas_negocio: { Args: { p_negocio: string }; Returns: string[] }
      alinhar_negocio_com_proposta: {
        Args: { p_proposta: string }
        Returns: undefined
      }
      aprovar_dispositivo: {
        Args: { p_id: string; p_meu_token: string }
        Returns: undefined
      }
      aprovar_proposta: { Args: { p_proposta: string }; Returns: undefined }
      ativar_sequencia: { Args: { p_sequencia: string }; Returns: number }
      campo_preenchido: {
        Args: { p_campo: string; p_negocio: string; p_tipo: string }
        Returns: boolean
      }
      cancelar_proposta: { Args: { p_proposta: string }; Returns: undefined }
      clonar_sequencia: { Args: { p_sequencia: string }; Returns: string }
      concluir_tarefa_google: {
        Args: { p_concluida_em: string; p_conta: string; p_google_id: string }
        Returns: boolean
      }
      conectar_conta_gmail: {
        Args: {
          p_email: string
          p_nome_remetente: string
          p_refresh_token: string
          p_user_id: string
        }
        Returns: string
      }
      conexao_mcp_valida: { Args: never; Returns: boolean }
      conversas_para_verificar: {
        Args: never
        Returns: {
          conta_email: string
          conta_id: string
          contato_email: string
          inscricao_id: string
          threads: string[]
        }[]
      }
      criar_proposta: {
        Args: { p_formato?: string; p_negocio: string }
        Returns: string
      }
      definir_super_admin: {
        Args: { p_super_admin: boolean; p_user_id: string }
        Returns: undefined
      }
      desativar_conta_envio: { Args: { p_conta: string }; Returns: undefined }
      descadastrar: { Args: { p_token: string }; Returns: boolean }
      descadastrar_contato: {
        Args: { p_contato: string; p_motivo?: string }
        Returns: boolean
      }
      desfazer_liberacao: { Args: { p_dia?: string }; Returns: number }
      devolver_proposta: {
        Args: { p_comentario: string; p_proposta: string }
        Returns: undefined
      }
      dispositivo_valido: { Args: { p_token: string }; Returns: boolean }
      e_admin: { Args: never; Returns: boolean }
      e_dia_util: { Args: { p_dia: string }; Returns: boolean }
      e_membro: { Args: never; Returns: boolean }
      e_super_admin: { Args: never; Returns: boolean }
      e_tipo_tarefa: { Args: { p_tipo: string }; Returns: boolean }
      enviar_proposta_para_aprovacao: {
        Args: { p_proposta: string }
        Returns: undefined
      }
      esta_descadastrado: { Args: { p_email: string }; Returns: boolean }
      fmt_brl: { Args: { v: number }; Returns: string }
      google_tarefas_ativar: {
        Args: { p_escopos: string[]; p_user: string }
        Returns: number
      }
      google_tarefas_conta_do_usuario: {
        Args: { p_user: string }
        Returns: string
      }
      google_tarefas_desativar: { Args: never; Returns: undefined }
      google_tarefas_lista_perdida: {
        Args: { p_conta: string }
        Returns: undefined
      }
      google_tarefas_marcar: {
        Args: {
          p_conta: string
          p_erro?: string
          p_lido_em?: string
          p_lista_id?: string
        }
        Returns: undefined
      }
      google_tarefas_proximos: { Args: { p_limite?: number }; Returns: Json[] }
      google_tarefas_registrar: {
        Args: {
          p_acao: string
          p_atividade: string
          p_conta: string
          p_erro?: string
          p_google_id?: string
        }
        Returns: undefined
      }
      hash_token: { Args: { p_token: string }; Returns: string }
      hoje_sp: { Args: never; Returns: string }
      itens_para_envio: { Args: never; Returns: string[] }
      itens_para_envio_da_conta: {
        Args: { p_conta: string }
        Returns: string[]
      }
      liberar_fila: { Args: { p_dia?: string }; Returns: number }
      limpar_pedidos_conexao_gmail: { Args: never; Returns: undefined }
      lista_membros: {
        Args: { p_lista: string }
        Returns: {
          contato_id: string
          origem: string
        }[]
      }
      marcar_proposta_enviada: {
        Args: { p_proposta: string }
        Returns: undefined
      }
      membros_com_acesso: {
        Args: never
        Returns: {
          criado_em: string
          email: string
          nome: string
          perfil_id: string
          perfil_nome: string
          super_admin: boolean
          ultimo_acesso_em: string
          user_id: string
        }[]
      }
      minha_conta_envio: { Args: never; Returns: string }
      minhas_permissoes: { Args: never; Returns: Json }
      montar_fila_do_dia: { Args: { p_dia?: string }; Returns: number }
      motor_finalizar: {
        Args: {
          p_enviados: number
          p_erros: number
          p_id: string
          p_observacao?: string
          p_respostas: number
        }
        Returns: undefined
      }
      motor_iniciar: { Args: never; Returns: string }
      motor_token_valido: { Args: { p_token: string }; Returns: boolean }
      mudar_status_proposta: {
        Args: { p_de: string[]; p_para: string; p_proposta: string }
        Returns: undefined
      }
      nivel_no_funil: { Args: { p_funil: string }; Returns: string }
      nivel_ordem: { Args: { p_nivel: string }; Returns: number }
      nova_versao_proposta: { Args: { p_proposta: string }; Returns: string }
      origem_requisicao: { Args: never; Returns: string }
      pausar_conta_envio: {
        Args: { p_conta: string; p_pausar: boolean }
        Returns: undefined
      }
      pausar_todos_envios: { Args: { p_pausar: boolean }; Returns: undefined }
      pode: { Args: { p_area: string; p_nivel: string }; Returns: boolean }
      pode_aprovar_propostas: { Args: never; Returns: boolean }
      pode_editar_configuracao: { Args: never; Returns: boolean }
      pode_escrever_atividades: { Args: never; Returns: boolean }
      pode_negocio: {
        Args: { p_negocio: string; p_nivel: string }
        Returns: boolean
      }
      pode_negocio_produto: {
        Args: { p_negocio_produto_id: string; p_nivel: string }
        Returns: boolean
      }
      pode_operar: { Args: never; Returns: boolean }
      pode_usar_conta_envio: { Args: { p_conta: string }; Returns: boolean }
      pode_ver_cadastros: { Args: never; Returns: boolean }
      previa_ativacao: { Args: { p_sequencia: string }; Returns: number }
      primeiro_envio_em: { Args: { p_sequencia: string }; Returns: string }
      proxima_numeracao_proposta: {
        Args: never
        Returns: Record<string, unknown>
      }
      reativar_conta_envio: { Args: { p_conta: string }; Returns: undefined }
      recadastrar: { Args: { p_token: string }; Returns: boolean }
      recalcular_totais_proposta: {
        Args: { p_proposta: string }
        Returns: undefined
      }
      recalcular_valores_negocio: {
        Args: { p_negocio: string }
        Returns: undefined
      }
      receber_contato_site: { Args: { p: Json }; Returns: Json }
      registrar_aceite_proposta: {
        Args: { p_proposta: string }
        Returns: undefined
      }
      registrar_bounce: {
        Args: { p_email: string; p_erro?: string }
        Returns: number
      }
      registrar_conexao_mcp: {
        Args: { p_client_id: string; p_nome?: string }
        Returns: string
      }
      registrar_dispositivo: {
        Args: { p_nome: string; p_token: string; p_user_agent: string }
        Returns: {
          aprovado: boolean
          codigo: string
          id: string
        }[]
      }
      registrar_envio: {
        Args: {
          p_assunto: string
          p_corpo: string
          p_gmail_id: string
          p_item: string
          p_message_id_rfc: string
          p_thread_id: string
        }
        Returns: undefined
      }
      registrar_erro_envio: {
        Args: { p_erro: string; p_item: string; p_permanente: boolean }
        Returns: undefined
      }
      registrar_recusa_proposta: {
        Args: {
          p_motivo?: string
          p_mover_para_perdido?: boolean
          p_obs?: string
          p_proposta: string
        }
        Returns: undefined
      }
      registrar_resposta: {
        Args: {
          p_automatica?: boolean
          p_gmail_id: string
          p_inscricao: string
          p_recebida_em: string
          p_thread_id: string
          p_trecho: string
        }
        Returns: boolean
      }
      reservar_envio: { Args: { p_item: string }; Returns: Json }
      retomar_inscricoes: { Args: { p_ids: string[] }; Returns: number }
      revogar_conexao_mcp: { Args: { p_id: string }; Returns: undefined }
      revogar_dispositivo: {
        Args: { p_id: string; p_meu_token: string }
        Returns: undefined
      }
      simular_rap: {
        Args: { p_negocio: string; p_premissas?: Json }
        Returns: {
          abatimento: number
          anual: number
          comissao_adquirente: number
          faixa: string
          mensalidade: number
          mes: number
          receita_cliente: number
          revendas_aderidas: number
          total_mes: number
          tpv_splitado: number
          tpv_total: number
          unico: number
        }[]
      }
      sincronizar_listas: { Args: { p_sequencia?: string }; Returns: number }
      somar_dias_uteis: {
        Args: { p_dia: string; p_dias: number }
        Returns: string
      }
      tocar_conexao_mcp: { Args: never; Returns: boolean }
      tocar_dispositivo: { Args: { p_token: string }; Returns: boolean }
      token_da_requisicao: { Args: never; Returns: string }
      token_gmail: { Args: { p_conta: string }; Returns: string }
      trocar_perfil_do_membro: {
        Args: { p_perfil_id: string; p_user_id: string }
        Returns: undefined
      }
      valor_cobranca: {
        Args: {
          p_forma: string
          p_qtd_item: number
          p_quantidade: number
          p_valor: number
          p_volume: number
        }
        Returns: number
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
