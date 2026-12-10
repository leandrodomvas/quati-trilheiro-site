// Organização das categorias do site.
// Baseada em como Decathlon, REI e Mercado Livre agrupam equipamento de trilha e camping:
// primeiro o departamento (o que a pessoa procura), depois o tipo de produto.
// Departamentos e tipos sem produto ficam escondidos automaticamente.
// Para criar um tipo novo, acrescente na lista "tipos" do departamento certo.

export type Tipo = { slug: string; nome: string };
export type Departamento = {
  slug: string;
  nome: string;
  curto: string; // nome curto para a trilha de categorias
  descricao: string;
  icone: 'mochila' | 'bota' | 'camada' | 'garrafa' | 'barraca' | 'lanterna' | 'bussola' | 'bastao';
  tipos: Tipo[];
};

export const departamentos: Departamento[] = [
  {
    slug: 'mochilas',
    nome: 'Mochilas e bolsas',
    curto: 'Mochilas',
    descricao: 'Mochila de ataque para o bate-volta, cargueira para o pernoite e o que vai junto.',
    icone: 'mochila',
    tipos: [
      { slug: 'ataque', nome: 'Mochila de ataque (até 35 L)' },
      { slug: 'cargueira', nome: 'Mochila cargueira (40 L ou mais)' },
      { slug: 'mochila-hidratacao', nome: 'Mochila de hidratação' },
      { slug: 'pochete', nome: 'Pochete e bolsa de peito' },
      { slug: 'capa-estanque', nome: 'Capa de chuva e saco estanque' },
    ],
  },
  {
    slug: 'calcados',
    nome: 'Calçados e meias',
    curto: 'Calçados',
    descricao: 'Onde menos vale economizar: o que segura o pé na subida e na lama.',
    icone: 'bota',
    tipos: [
      { slug: 'tenis', nome: 'Tênis de trilha' },
      { slug: 'bota', nome: 'Bota de trilha' },
      { slug: 'sandalia', nome: 'Sandália e papete' },
      { slug: 'meias', nome: 'Meias' },
      { slug: 'palmilha-polaina', nome: 'Palmilhas e polainas' },
    ],
  },
  {
    slug: 'roupas',
    nome: 'Roupas em camadas',
    curto: 'Roupas',
    descricao: 'O sistema de três camadas: tecido que seca rápido, algo que esquenta e algo que protege da chuva e do vento.',
    icone: 'camada',
    tipos: [
      { slug: 'primeira-camada', nome: '1ª camada: camisetas e segunda pele' },
      { slug: 'segunda-camada', nome: '2ª camada: fleece e jaqueta térmica' },
      { slug: 'terceira-camada', nome: '3ª camada: corta-vento e impermeável' },
      { slug: 'calcas', nome: 'Calças e bermudas' },
      { slug: 'cabeca-maos', nome: 'Chapéu, boné, gorro e luvas' },
    ],
  },
  {
    slug: 'agua-cozinha',
    nome: 'Água e cozinha',
    curto: 'Água e cozinha',
    descricao: 'Hidratação no caminho e o básico para cozinhar no acampamento.',
    icone: 'garrafa',
    tipos: [
      { slug: 'garrafas', nome: 'Garrafas e squeezes' },
      { slug: 'bolsa-hidratacao', nome: 'Bolsa de hidratação (refil)' },
      { slug: 'filtro', nome: 'Filtro e purificador de água' },
      { slug: 'fogareiro', nome: 'Fogareiro e gás' },
      { slug: 'panelas', nome: 'Panelas, canecas e talheres' },
      { slug: 'comida', nome: 'Comida de trilha' },
    ],
  },
  {
    slug: 'acampamento',
    nome: 'Acampamento leve',
    curto: 'Acampamento',
    descricao: 'Para o pernoite carregando tudo nas costas: dormir bem sem pesar demais.',
    icone: 'barraca',
    tipos: [
      { slug: 'barraca', nome: 'Barraca' },
      { slug: 'saco-de-dormir', nome: 'Saco de dormir' },
      { slug: 'isolante', nome: 'Isolante e colchão inflável' },
      { slug: 'travesseiro', nome: 'Travesseiro' },
      { slug: 'rede-tarp', nome: 'Rede e tarp' },
    ],
  },
  {
    slug: 'luz-energia',
    nome: 'Iluminação e energia',
    curto: 'Luz e energia',
    descricao: 'Para não ser pego pelo escuro na descida e manter o celular vivo.',
    icone: 'lanterna',
    tipos: [
      { slug: 'lanterna-cabeca', nome: 'Lanterna de cabeça' },
      { slug: 'lanterna', nome: 'Lanterna de mão e lampião' },
      { slug: 'energia', nome: 'Power bank e painel solar' },
    ],
  },
  {
    slug: 'seguranca',
    nome: 'Segurança e navegação',
    curto: 'Segurança',
    descricao: 'O que ninguém quer usar, mas todo mundo precisa ter na mochila.',
    icone: 'bussola',
    tipos: [
      { slug: 'primeiros-socorros', nome: 'Kit de primeiros socorros' },
      { slug: 'emergencia', nome: 'Apito, manta térmica e emergência' },
      { slug: 'navegacao', nome: 'Bússola, GPS e relógio' },
      { slug: 'canivete', nome: 'Canivete e multiferramenta' },
      { slug: 'protetor-repelente', nome: 'Protetor solar e repelente' },
    ],
  },
  {
    slug: 'acessorios',
    nome: 'Acessórios',
    curto: 'Acessórios',
    descricao: 'Os pequenos itens que deixam a trilha mais fácil.',
    icone: 'bastao',
    tipos: [
      { slug: 'bastao', nome: 'Bastão de caminhada' },
      { slug: 'oculos', nome: 'Óculos de sol' },
      { slug: 'organizacao', nome: 'Organizadores e mosquetões' },
      { slug: 'celular', nome: 'Capa e suporte de celular' },
      { slug: 'outros', nome: 'Outros achados' },
    ],
  },
];

export const departamentoPorSlug = (slug: string) => departamentos.find((d) => d.slug === slug);
