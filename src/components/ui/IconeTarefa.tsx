import {
  Calendar,
  CalendarDays,
  Car,
  CheckSquare,
  ClipboardList,
  Clock,
  Coffee,
  DollarSign,
  FileSearch,
  FileSignature,
  FileText,
  Flag,
  Handshake,
  Mail,
  MapPin,
  MessageCircle,
  Network,
  Phone,
  Presentation,
  Search,
  Send,
  Star,
  Truck,
  Users,
  Video,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { createElement } from "react";
import { ICONE_PADRAO } from "@/lib/tiposTarefa";

/**
 * O ícone de um tipo de tarefa, desenhado pelo nome lucide que o cadastro
 * gravou em `tarefa_tipos.icone` (19/11/2026).
 *
 * O mapa é escrito à mão, e não `import * as lucide`, por dois motivos: o
 * lucide tem mais de mil ícones e importar todos levaria a biblioteca inteira
 * para o pacote do navegador, e o cadastro oferece uma grade curta — o que
 * está aqui é essa grade mais os nomes que os sete tipos de sistema já usam.
 *
 * Nome que não está no mapa cai no `check-square`, que é o mesmo padrão do
 * banco. Assim, tipo configurado por fora da tela (direto no banco) aparece
 * com desenho genérico em vez de buraco.
 */
const DESENHOS: Record<string, LucideIcon> = {
  phone: Phone,
  users: Users,
  mail: Mail,
  "message-circle": MessageCircle,
  // O lucide v1 não traz ícone de marca. Rede é o mais próximo do que o
  // LinkedIn é no fluxo: contato por rede profissional.
  linkedin: Network,
  network: Network,
  "clipboard-list": ClipboardList,
  "file-search": FileSearch,
  "map-pin": MapPin,
  car: Car,
  video: Video,
  calendar: Calendar,
  "calendar-days": CalendarDays,
  "file-text": FileText,
  handshake: Handshake,
  presentation: Presentation,
  send: Send,
  search: Search,
  wrench: Wrench,
  truck: Truck,
  "dollar-sign": DollarSign,
  "file-signature": FileSignature,
  coffee: Coffee,
  star: Star,
  flag: Flag,
  "check-square": CheckSquare,
  // Apelidos do mesmo desenho, que o lucide renomeou entre versões.
  "square-check": CheckSquare,
  "square-check-big": CheckSquare,
  clock: Clock,
};

export function desenhoDoIcone(nome: string | null | undefined): LucideIcon {
  const chave = (nome ?? "").trim().toLowerCase();
  return DESENHOS[chave] ?? DESENHOS[ICONE_PADRAO];
}

export interface IconeTarefaProps {
  /** O nome lucide gravado no tipo, em minúsculas e com hífen. */
  nome: string | null | undefined;
  /** 15 em botões e linhas, 16 em listas, 18 em faixas. */
  tamanho?: number;
  espessura?: number;
  className?: string;
  /** Pinta o traço com a cor do tipo. Sem ela, o ícone herda a cor do texto. */
  cor?: string | null;
}

export function IconeTarefa({
  nome,
  tamanho = 16,
  espessura = 1.8,
  className,
  cor,
}: IconeTarefaProps) {
  // `createElement`, e não `<Desenho />`: o desenho vem de um mapa fixo de
  // ícones, não é componente criado a cada render (react-hooks/static-components).
  return createElement(desenhoDoIcone(nome), {
    width: tamanho,
    height: tamanho,
    strokeWidth: espessura,
    "aria-hidden": true,
    className,
    style: cor ? { color: cor } : undefined,
  });
}
