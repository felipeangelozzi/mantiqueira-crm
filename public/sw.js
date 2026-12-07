/**
 * Service worker mínimo do Sistema Órbita.
 *
 * Ele existe por um motivo só: o Chrome exige um service worker com handler
 * de `fetch` para oferecer "Instalar app". Por isso o handler apenas repassa
 * para a rede.
 *
 * NÃO guarda nada em cache — nem páginas, nem assets, nem as respostas do
 * Supabase. Num sistema atrás de login, cache aqui traria dois problemas:
 * tela velha depois de um deploy, com o usuário vendo uma versão antiga sem
 * saber, e dado de um usuário sobrando no aparelho depois que ele sai. Se um
 * dia valer a pena funcionar offline, isso é uma decisão de produto, com
 * estratégia de invalidação própria.
 */

self.addEventListener("install", () => {
  // Assume o lugar do worker anterior sem esperar as abas fecharem: sem cache,
  // não há motivo para a troca ser gradual.
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

/**
 * O portal molPay (/molpay-demo/) fica inteiramente fora daqui. Ele não é
 * atendido, não é cacheado e nem passa por este worker: o `return` sem
 * `respondWith` devolve o pedido ao navegador, que busca na rede direto.
 *
 * O motivo é o peso e o tipo do que ele carrega: 9,6 MB de `.wasm` e 6 MB de
 * `.data` do Postgres no navegador. Reemitir isso com `fetch(event.request)`
 * passa os bytes pela thread do worker sem ganho nenhum, e é o caminho em que
 * a compilação em streaming do WebAssembly costuma se perder.
 */
const PORTAL_MOLPAY = "/molpay-demo/";

self.addEventListener("fetch", (event) => {
  const caminho = new URL(event.request.url).pathname;
  if (caminho === "/molpay-demo" || caminho.startsWith(PORTAL_MOLPAY)) return;

  event.respondWith(fetch(event.request));
});
