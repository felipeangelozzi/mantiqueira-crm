import {
  Ban,
  Lock,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardList,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Info,
  Mail,
  MessageCircle,
  Network,
  Paperclip,
  Pause,
  Phone,
  Plus,
  Reply,
  Search,
  Send,
  Trash2,
  TriangleAlert,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

export type NomeIcone =
  | "mais"
  | "check"
  | "pausa"
  | "busca"
  | "alerta"
  | "relogio"
  | "copiar"
  | "info"
  | "enviar"
  | "externo"
  | "fechar"
  | "seta"
  | "email"
  | "responder"
  | "bloqueio"
  | "ligacao"
  | "reuniao"
  | "whatsapp"
  | "linkedin"
  | "plano"
  | "dossie"
  | "anexo"
  | "lixeira"
  | "cadeado"
  | "pessoas";

const ICONES: Record<NomeIcone, LucideIcon> = {
  mais: Plus,
  cadeado: Lock,
  pessoas: Users,
  check: Check,
  pausa: Pause,
  busca: Search,
  alerta: TriangleAlert,
  relogio: Clock,
  copiar: Copy,
  info: Info,
  enviar: Send,
  externo: ExternalLink,
  fechar: X,
  seta: ChevronDown,
  email: Mail,
  responder: Reply,
  bloqueio: Ban,
  // Tipos de tarefa (ADM-33, etapa B): cada um com um desenho próprio, para
  // a pessoa reconhecer o tipo sem ler o rótulo.
  ligacao: Phone,
  reuniao: CalendarDays,
  whatsapp: MessageCircle,
  // O lucide v1 não traz ícone de marca. Rede é o mais próximo do que o
  // LinkedIn é no fluxo: contato por rede profissional.
  linkedin: Network,
  plano: ClipboardList,
  dossie: FileText,
  anexo: Paperclip,
  lixeira: Trash2,
};

export interface IconeProps {
  nome: NomeIcone;
  /** 15 em botões, 16 em linhas, 18 em faixas, 20 em estados vazios. */
  tamanho?: number;
  espessura?: number;
  className?: string;
}

export function Icone({ nome, tamanho = 16, espessura = 1.8, className }: IconeProps) {
  const Desenho = ICONES[nome] ?? Info;
  return (
    <Desenho
      width={tamanho}
      height={tamanho}
      strokeWidth={espessura}
      aria-hidden="true"
      className={className}
    />
  );
}
