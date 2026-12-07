/**
 * Gera os ícones do PWA a partir de src/app/icon.png (512×512), sem
 * redesenhar a marca. Rodar com `node scripts/gerar-icones.mjs` quando o
 * ícone de origem mudar; os PNGs ficam versionados em public/icones.
 */
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

/** Espaço Profundo do tokens.css, o mesmo das cores do manifesto. */
const FUNDO = "#070A13";
const ORIGEM = "src/app/icon.png";
const DESTINO = "public/icones";

/**
 * O ícone maskable é recortado pelo sistema (círculo no Android, quadrado
 * arredondado em outros), então a marca precisa caber na área segura
 * central: 80% do lado, o mínimo recomendado pela especificação.
 */
const AREA_SEGURA = 0.8;

async function any(lado) {
  await sharp(ORIGEM)
    .resize(lado, lado, { fit: "contain", background: FUNDO })
    .flatten({ background: FUNDO })
    .png()
    .toFile(`${DESTINO}/icone-${lado}.png`);
  console.log(`icone-${lado}.png  ${lado}×${lado}  any`);
}

async function maskable(lado) {
  const marca = Math.round(lado * AREA_SEGURA);
  const margem = Math.round((lado - marca) / 2);
  const dentro = await sharp(ORIGEM).resize(marca, marca, { fit: "contain", background: FUNDO }).png().toBuffer();

  await sharp({
    create: { width: lado, height: lado, channels: 4, background: FUNDO },
  })
    .composite([{ input: dentro, top: margem, left: margem }])
    // Sem canal alfa: o maskable precisa pintar o quadrado inteiro, porque o
    // sistema recorta a forma que quiser por cima dele.
    .flatten({ background: FUNDO })
    .removeAlpha()
    .png()
    .toFile(`${DESTINO}/icone-maskable-${lado}.png`);
  console.log(`icone-maskable-${lado}.png  ${lado}×${lado}  maskable (marca em ${Math.round(AREA_SEGURA * 100)}%)`);
}

await mkdir(DESTINO, { recursive: true });
await any(192);
await any(512);
await maskable(512);
