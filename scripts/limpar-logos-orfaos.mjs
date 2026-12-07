/**
 * Limpeza única dos logos órfãos do bucket `empresa-logos` (ADM-61).
 *
 * Órfão é o arquivo que sobrou de uma troca de logo e não é mais o
 * `logo_path` de empresa nenhuma. Eles apareceram entre 17 e 20/10/2026,
 * quando o bucket não tinha policy de `select` em `storage.objects` e o
 * Storage devolvia 200 com lista vazia em vez de apagar. A policy já está
 * nos dois ambientes; isto aqui é só varrer o que ficou para trás.
 *
 * Fica fora do app de propósito: é script de uma vez só, roda com a service
 * role, e nada disso pode existir dentro de um caminho de requisição.
 *
 * A remoção sai pela API do Storage, nunca por `delete` em `storage.objects`:
 * apagar a linha deixaria o arquivo no disco sem dono, que é pior do que o
 * órfão.
 *
 * Como rodar, do diretório do projeto, com as duas variáveis no ambiente da
 * própria chamada (não as grave em arquivo nenhum):
 *
 *   SUPABASE_URL=https://<ref>.supabase.co \
 *   SUPABASE_SERVICE_ROLE_KEY=<chave> \
 *   node scripts/limpar-logos-orfaos.mjs
 *
 * Sem `--apagar` ele só mostra o que faria. Para apagar de verdade:
 *
 *   ... node scripts/limpar-logos-orfaos.mjs --apagar
 *
 * A chave nunca é impressa, nem gravada, nem mandada para lugar nenhum além
 * do próprio Supabase.
 */

import { createClient } from "@supabase/supabase-js";

const BUCKET = "empresa-logos";

/**
 * A lista aprovada pelo Felipe em 20/10/2026, para o PROD, e nada além dela.
 *
 * É fixa de propósito. Um script que descobre sozinho o que apagar em
 * produção é um script que um dia apaga o que não devia; este só sabe
 * remover o que já foi conferido e aprovado, e ainda assim confere de novo.
 */
const APROVADOS = [
  "51d1e1f1-82a2-427e-833f-d3273ea430da/logo-1792503025.png", // Gelius, ícone antigo
  "6d9884cf-4b76-45e8-a4e7-3601fcdb3ef4/logo-1792503007.png", // Ônix, original sem fundo
  "6d9884cf-4b76-45e8-a4e7-3601fcdb3ef4/logo-1792509332.png", // Ônix, arquivo corrompido
];

const url = process.env.SUPABASE_URL ?? "";
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const apagarDeVerdade = process.argv.includes("--apagar");

if (!url || !chave) {
  console.error(
    "Faltam SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente. Veja o cabeçalho deste arquivo.",
  );
  process.exit(1);
}

const supabase = createClient(url, chave, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// O projeto, para a pessoa ver em qual banco está mexendo antes de apagar.
// É a referência do endereço, que é pública; a chave não aparece em lugar nenhum.
const projeto = new URL(url).hostname.split(".")[0];
console.log(`Projeto: ${projeto}`);
console.log(`Modo: ${apagarDeVerdade ? "APAGAR" : "só mostrar (sem --apagar)"}\n`);

/* ------------------------------------------------- 1. Conferir de novo */

// Caminho que ainda é logo de alguém não é órfão, e aí não se apaga nada:
// melhor parar a limpeza inteira do que deixar uma empresa sem logo.
const { data: emUso, error: erroEmpresas } = await supabase
  .from("empresas")
  .select("id, nome, logo_path")
  .in("logo_path", APROVADOS);

if (erroEmpresas) {
  console.error("Não foi possível conferir as empresas:", erroEmpresas.message);
  process.exit(1);
}

if (emUso?.length) {
  console.error("PAROU. Estes caminhos ainda são o logo de alguém:\n");
  for (const empresa of emUso) {
    console.error(`  ${empresa.logo_path}  →  ${empresa.nome} (${empresa.id})`);
  }
  console.error("\nNada foi apagado. Confira a lista antes de rodar de novo.");
  process.exit(1);
}

console.log(`Conferido: nenhum dos ${APROVADOS.length} caminhos é logo de empresa.\n`);

for (const caminho of APROVADOS) console.log(`  ${caminho}`);
console.log("");

/* --------------------------------------------------------- 2. Apagar */

if (!apagarDeVerdade) {
  console.log("Nada foi apagado. Rode de novo com --apagar para valer.");
  process.exit(0);
}

const { data: apagados, error: erroRemover } = await supabase.storage
  .from(BUCKET)
  .remove(APROVADOS);

if (erroRemover) {
  console.error("Falha ao apagar:", erroRemover.message);
  process.exit(1);
}

console.log(`Apagados: ${apagados?.length ?? 0} de ${APROVADOS.length}.`);

// Lista vazia sem erro é o sintoma de policy faltando, que foi a causa de
// tudo isto. Se aparecer de novo, não é o script: é o banco.
if (!apagados?.length) {
  console.error(
    "O Storage não apagou nada e não acusou erro. Confira a policy de select de storage.objects.",
  );
  process.exit(1);
}

/* ------------------------------------------- 3. Conferir o que sobrou */

const { data: arquivos, error: erroLista } = await supabase.storage
  .from(BUCKET)
  .list("", { limit: 1000 });

const { data: pastas } = await supabase
  .from("empresas")
  .select("id")
  .not("logo_path", "is", null);

if (erroLista) {
  console.error("Apagou, mas não deu para listar o que sobrou:", erroLista.message);
  process.exit(1);
}

console.log("\nNa raiz do bucket sobrou:");
for (const arquivo of arquivos ?? []) console.log(`  ${arquivo.name}`);
console.log(`\nEmpresas com logo agora: ${pastas?.length ?? 0}.`);
console.log("Confirme a limpeza com a consulta do passo 2 do SQL manual.");
