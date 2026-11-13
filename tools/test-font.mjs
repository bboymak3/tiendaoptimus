import sharp from 'sharp';

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="80">
  <rect width="300" height="80" fill="#111111"/>
  <text x="10" y="52" font-family="Arial" font-size="32" font-weight="bold" fill="#ffffff">PRUEBA 123</text>
</svg>`;
const buf = await sharp({ create: { width: 300, height: 80, channels: 3, background: '#111111' } })
  .composite([{ input: Buffer.from(svg) }])
  .png()
  .toBuffer();
const stats = await sharp(buf).stats();
console.log('means:', stats.channels.map(c => Math.round(c.mean)));
await sharp(buf).png().toFile('test-font.png');
console.log('saved test-font.png');
