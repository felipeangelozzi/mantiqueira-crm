import { test } from "node:test";
import assert from "node:assert/strict";
import {
  grupoParcial,
  limparLugares,
  montarConsultas,
  perfilDoInstagram,
  scoreContato,
  scoreDemanda,
  whatsappDe,
} from "../raspagem.ts";

test("Instagram sai como @perfil de URL ou @, e ignora links de post", () => {
  assert.equal(perfilDoInstagram("https://www.instagram.com/Clinica.Bela/"), "@clinica.bela");
  assert.equal(perfilDoInstagram("@Bela_Estetica"), "@bela_estetica");
  assert.equal(perfilDoInstagram("https://instagram.com/p/abc123"), null);
  assert.equal(perfilDoInstagram("", null, "https://site.com"), null);
});

test("WhatsApp só de celular, no formato 55DD9", () => {
  assert.equal(whatsappDe("+55 35 99876-5432"), "5535998765432");
  assert.equal(whatsappDe("(35) 3422-1000", "35 98888-7777"), "5535988887777");
  assert.equal(whatsappDe("(35) 3422-1000"), null);
});

test("Demanda: 200 avaliações dão 20 de volume e nota 4,8 dá 10", () => {
  assert.equal(scoreDemanda(4.9, 200), 30);
  assert.equal(scoreDemanda(5, 3), scoreDemanda(0, 3));
  assert.equal(scoreDemanda(null, null), 0);
});

test("Contato e grupo provisório sobre 60", () => {
  assert.equal(scoreContato("@x", "55", "https://x.com"), 10);
  assert.equal(scoreContato(null, null, null), 0);
  assert.equal(grupoParcial(42), "A");
  assert.equal(grupoParcial(41), "B");
  assert.equal(grupoParcial(27), "C");
});

test("uma consulta por termo e cidade, sem repetir", () => {
  assert.deepEqual(montarConsultas(["laser", "laser", " "], ["Pouso Alegre, MG", "Pouso Alegre, MG"]), [
    "laser, Pouso Alegre, MG, Brasil",
  ]);
});

test("limpeza descarta fechada, fora do perfil e repetida, e ordena por score", () => {
  const r = limparLugares([
    [
      { name: "Clínica Bela", place_id: "1", category: "Clínica de estética", rating: 4.9, reviews: 250,
        site: "https://instagram.com/clinicabela", phone: "+55 35 99876-5432", city: "Pouso Alegre", state: "Minas Gerais" },
      { name: "Clínica Bela", place_id: "1", category: "Clínica de estética" },
      { name: "Barbearia do Zé", place_id: "2", category: "Barbearia" },
      { name: "Espaço Laser", place_id: "3", category: "Depilação a laser", business_status: "CLOSED_PERMANENTLY" },
    ],
    [{ name: "Studio Sobrancelha", place_id: "4", category: "Design de sobrancelhas", rating: 4.0, reviews: 4 }],
  ]);
  assert.deepEqual(r.descartes, { sem_place_id: 0, duplicada: 1, fechada: 1, fora_do_perfil: 1 });
  assert.equal(r.clinicas.length, 2);
  const [primeira] = r.clinicas;
  assert.equal(primeira.nome, "Clínica Bela");
  assert.equal(primeira.instagram, "@clinicabela");
  assert.equal(primeira.uf, "MG");
  assert.equal(primeira.site, null);
  assert.equal(primeira.grupo, "A");
  assert.equal(r.clinicas[1].segmento, "micropigmentacao");
});
