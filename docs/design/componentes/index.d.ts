// Órbita Solutions · tipos dos componentes (window.Orbita). Documentação, não é checada.
import type { ReactNode, ButtonHTMLAttributes, InputHTMLAttributes } from 'react';

export type Tom = 'acento' | 'sucesso' | 'atencao' | 'erro' | 'neutro';
export type NomeIcone = 'mais' | 'check' | 'pausa' | 'busca' | 'alerta' | 'relogio' | 'info' | 'enviar' | 'externo' | 'fechar' | 'seta' | 'email' | 'responder' | 'bloqueio';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primario: Gradiente Órbita, um por tela. secundario: padrão. fantasma: ação de texto. perigo: ações que cancelam ou removem. */
  variante?: 'primario' | 'secundario' | 'fantasma' | 'perigo';
  /** toque = 44px, para celular. */
  tamanho?: 'padrao' | 'toque';
  icone?: NomeIcone;
  /** Só o ícone. Exige aria-label. */
  somenteIcone?: boolean;
  /** Vira um link com cara de botão. */
  href?: string;
  children?: ReactNode;
}
export interface IconeProps { nome: NomeIcone; tamanho?: number; espessura?: number; className?: string; }
export interface TagProps { variante?: 'padrao' | 'contorno'; children: ReactNode; className?: string; }
export interface StatusBadgeProps {
  /** Valores do campo inscricoes.status, mais agendado e enviado para a fila. */
  status?: 'ativa' | 'pausada' | 'respondeu' | 'concluida' | 'cancelada' | 'descadastrou' | 'erro' | 'agendado' | 'enviado';
  /** Sobrescreve o tom do status, ou define o tom de um selo livre. */
  tom?: Tom;
  /** Texto livre no lugar do rótulo padrão. */
  children?: ReactNode;
  className?: string;
}
export interface EmailQualityBadgeProps {
  /** Valores do campo contatos.qualidade_email. */
  qualidade: 'nominal_validado' | 'nominal' | 'generico' | 'sem_email' | 'nao_avaliado';
  className?: string;
}
export interface ToqueMeterProps { atual: number; total?: number; tom?: 'acento' | 'neutro'; semTexto?: boolean; }
export interface CardProps { titulo?: ReactNode; subtitulo?: ReactNode; acao?: ReactNode; destaque?: boolean; semPadding?: boolean; children?: ReactNode; className?: string; }
export interface KpiCardProps { rotulo: string; valor: ReactNode; sufixo?: string; detalhe?: ReactNode; progresso?: number; tom?: 'acento' | 'atencao'; className?: string; }
export interface BannerProps { tom?: 'acento' | 'atencao' | 'erro'; titulo: ReactNode; texto?: ReactNode; acao?: ReactNode; className?: string; }
export interface EmptyStateProps { titulo: ReactNode; texto?: ReactNode; icone?: NomeIcone | null; acao?: ReactNode; className?: string; }
export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> { rotulo: ReactNode; ajuda?: ReactNode; erro?: ReactNode; }
export interface SearchFieldProps extends InputHTMLAttributes<HTMLInputElement> { rotulo?: string; }
export interface SegmentedOpcao { valor: string; rotulo: ReactNode; contagem?: number | string; }
export interface SegmentedProps { opcoes: SegmentedOpcao[]; valor?: string; valorInicial?: string; onChange?: (valor: string) => void; rotulo: string; className?: string; }
export interface SwitchProps { ligado?: boolean; ligadoInicial?: boolean; onChange?: (ligado: boolean) => void; rotulo?: string; texto?: ReactNode; }
export interface AvatarProps { nome?: string; iniciais?: string; tamanho?: 'padrao' | 'sm'; className?: string; }

export declare function Button(p: ButtonProps): JSX.Element;
export declare function Icone(p: IconeProps): JSX.Element;
export declare function Tag(p: TagProps): JSX.Element;
export declare function StatusBadge(p: StatusBadgeProps): JSX.Element;
export declare function EmailQualityBadge(p: EmailQualityBadgeProps): JSX.Element;
export declare function ToqueMeter(p: ToqueMeterProps): JSX.Element;
export declare function Card(p: CardProps): JSX.Element;
export declare function KpiCard(p: KpiCardProps): JSX.Element;
export declare function Banner(p: BannerProps): JSX.Element;
export declare function EmptyState(p: EmptyStateProps): JSX.Element;
export declare function TextField(p: TextFieldProps): JSX.Element;
export declare function SearchField(p: SearchFieldProps): JSX.Element;
export declare function Segmented(p: SegmentedProps): JSX.Element;
export declare function Switch(p: SwitchProps): JSX.Element;
export declare function Avatar(p: AvatarProps): JSX.Element;
