import { Types } from 'mongoose';

/**
 * Família fictícia mostrada aos visitantes. Todos os sobrenomes são de árvores.
 * Inclui adoção, segundo casamento e meio-irmão para exercitar os parentescos.
 */
const PEOPLE = {
  benedito: { name: 'Benedito Oliveira', gender: 'masculino', birthDate: '1921', deathDate: '1994', birthPlace: 'Cachoeira, BA', notes: 'Marceneiro. Só se sabe o ano de nascimento.' },
  jacira: { name: 'Jacira Pereira', gender: 'feminino', birthDate: '1926-06-24', deathDate: '2011-09-02', birthPlace: 'Santo Amaro, BA', partners: ['benedito'] },
  olavo: { name: 'Olavo Nogueira', gender: 'masculino', birthDate: '1929-03-11', deathDate: '2003', birthPlace: 'Lençóis, BA' },
  cecilia: { name: 'Cecília Carvalho', gender: 'feminino', birthDate: '1933-12-01', deathDate: '2019-04-17', birthPlace: 'Lençóis, BA', partners: ['olavo'] },

  lourdes: { name: 'Lourdes Oliveira', gender: 'feminino', birthDate: '1950-02-11', parents: ['benedito', 'jacira'] },
  davi: { name: 'Davi Macieira', gender: 'masculino', birthDate: '1948', partners: ['lourdes'] },
  antonio: { name: 'Antônio Oliveira', gender: 'masculino', birthDate: '1953-06-13', birthPlace: 'Salvador, BA', parents: ['benedito', 'jacira'] },
  sonia: { name: 'Sônia Figueira', gender: 'feminino', birthDate: '1955-08-30', partners: ['antonio'], notes: 'Primeiro casamento de Antônio.' },
  helena: { name: 'Helena Nogueira', gender: 'feminino', birthDate: '1957-10-05', birthPlace: 'Lençóis, BA', parents: ['olavo', 'cecilia'], partners: ['antonio'] },
  raul: { name: 'Raul Nogueira', gender: 'masculino', birthDate: '1961-01-20', parents: ['olavo', 'cecilia'] },

  taina: { name: 'Tainá Macieira', gender: 'feminino', birthDate: '1982-04-19', adoptiveParents: ['lourdes', 'davi'] },
  renato: { name: 'Renato Figueira', gender: 'masculino', birthDate: '1978-11-03', parents: ['antonio', 'sonia'] },
  marina: { name: 'Marina Nogueira', gender: 'feminino', birthDate: '1984-05-10', birthPlace: 'Salvador, BA', parents: ['antonio', 'helena'], notes: 'Começou esta árvore a partir das histórias da avó Cecília.' },
  tomas: { name: 'Tomás Moreira', gender: 'masculino', birthDate: '1983-07-22', partners: ['marina'] },
  caio: { name: 'Caio Nogueira', gender: 'masculino', birthDate: '1987-09-14', parents: ['antonio', 'helena'] },

  clara: { name: 'Clara Figueira', gender: 'feminino', birthDate: '2008-03-08', parents: ['renato'] },
  iara: { name: 'Iara Moreira', gender: 'feminino', birthDate: '2012-12-12', parents: ['marina', 'tomas'] },
  bento: { name: 'Bento Moreira', gender: 'masculino', birthDate: '2016-08-27', parents: ['marina', 'tomas'] },
};

export function buildDemoFamily(owner, expiresAt) {
  const ids = Object.fromEntries(Object.keys(PEOPLE).map((key) => [key, new Types.ObjectId()]));

  // No objeto acima o cônjuge é declarado de um lado só; no banco ele fica nos dois.
  const partners = Object.fromEntries(Object.keys(PEOPLE).map((key) => [key, []]));
  for (const [key, person] of Object.entries(PEOPLE)) {
    for (const partner of person.partners ?? []) {
      partners[key].push(ids[partner]);
      partners[partner].push(ids[key]);
    }
  }

  const members = Object.entries(PEOPLE).map(([key, { parents = [], adoptiveParents = [], ...person }]) => ({
    ...person,
    _id: ids[key],
    owner,
    expiresAt,
    partners: partners[key],
    parents: [
      ...parents.map((parent) => ({ member: ids[parent], type: 'biologica' })),
      ...adoptiveParents.map((parent) => ({ member: ids[parent], type: 'adotiva' })),
    ],
  }));

  return { members, focusMember: ids.marina };
}
