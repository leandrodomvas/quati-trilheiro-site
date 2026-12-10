import { adsense } from '../lib/site';

// ads.txt do AdSense: gerado a partir do ID de editor em src/lib/site.ts.
// Enquanto o AdSense não estiver configurado, o arquivo sai vazio.
export function GET() {
  const id = adsense.cliente.replace(/^ca-/, '');
  const linha = id ? `google.com, ${id}, DIRECT, f08c47fec0942fa0\n` : '';
  return new Response(linha, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
