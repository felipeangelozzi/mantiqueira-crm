/**
 * Ponte entre o middleware e o render da página.
 *
 * O middleware já conferiu a sessão no servidor de auth nesta mesma
 * requisição. Repetir essa ida no layout custa uma volta de rede inteira até o
 * Supabase, e a tela inteira espera por ela. Em vez disso, o middleware passa
 * adiante o id de quem está autenticado e o render aproveita.
 *
 * Por que isso não enfraquece a segurança:
 *
 * 1. O middleware apaga o cabeçalho que vier de fora antes de escrever o dele,
 *    então ninguém de fora consegue injetar um id.
 * 2. O id só diz qual linha de `membros` procurar. Quem autoriza a leitura
 *    continua sendo o RLS, com o cookie de sessão e o cabeçalho do aparelho.
 *    Um id forjado não traria linha nenhuma.
 * 3. MFA aal2 e aparelho aprovado continuam conferidos no middleware, a cada
 *    requisição, como antes.
 */
export const CABECALHO_USUARIO = "x-orbita-usuario";

/**
 * O caminho que o navegador pediu, passado adiante pelo middleware.
 *
 * O layout do app precisa saber em que área a pessoa está para barrar quem
 * não tem acesso ANTES de a página montar a consulta (ADM-64). Um layout do
 * App Router não recebe o endereço: ele só conhece o que está abaixo dele.
 * Fazer a checagem em cada página espalharia a regra por dezenas de arquivos,
 * e o primeiro esquecimento seria um furo silencioso.
 *
 * Vale a mesma regra do cabeçalho de usuário: é apagado antes de ser escrito,
 * e serve só para escolher a área. A trava de verdade continua sendo a policy
 * do banco, que devolveria vazio de qualquer jeito.
 */
export const CABECALHO_CAMINHO = "x-orbita-caminho";
