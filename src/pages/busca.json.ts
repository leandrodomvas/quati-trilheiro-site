import { produtos, nomeDoTipo } from '../lib/catalogo';
import { departamentoPorSlug } from '../data/categorias';

// Índice pequeno para a busca (gerado no build, sem servidor).
export function GET() {
  const indice = produtos.map((p) => ({
    id: p.id,
    nome: p.nome,
    marca: p.marca ?? '',
    tipo: nomeDoTipo(p.departamento, p.tipo),
    departamento: departamentoPorSlug(p.departamento)?.nome ?? '',
    imagem: p.imagem,
    url: `/categoria/${p.departamento}/#${p.id}`,
  }));
  return new Response(JSON.stringify(indice), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
