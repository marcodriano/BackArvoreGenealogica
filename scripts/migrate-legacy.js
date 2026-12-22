/**
 * Leva as pessoas cadastradas na versão 1 para uma conta da versão 2.
 *
 *   npm run migrate:legacy -- voce@exemplo.com              mostra o que seria feito
 *   npm run migrate:legacy -- voce@exemplo.com --confirmar  grava
 *
 * A versão 1 guardava só um texto ("avô", "tia") sem dizer de quem. Isso não basta
 * para montar os vínculos, então cada pessoa entra solta, com o parentesco antigo
 * nas anotações, e é ligada às demais pela tela.
 */
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { Member } from '../src/models/Member.js';
import { User } from '../src/models/User.js';

const FEMALE = ['mãe', 'irmã', 'avó', 'tia', 'prima'];
const MALE = ['pai', 'irmão', 'avô', 'tio', 'primo', 'sobrinho', 'neto'];

const args = process.argv.slice(2);
const email = args.find((arg) => !arg.startsWith('--'))?.toLowerCase();
const confirmed = args.includes('--confirmar');

if (!email) {
  console.error('Informe o e-mail da conta de destino: npm run migrate:legacy -- voce@exemplo.com');
  process.exit(1);
}

await mongoose.connect(env.mongoUri);
try {
  const user = await User.findOne({ email });
  if (!user) throw new Error(`Nenhuma conta com o e-mail ${email}. Crie a conta no site primeiro.`);

  // Acesso direto à coleção: o modelo novo não conhece os campos antigos.
  const legacy = await Member.collection.find({ owner: { $exists: false } }).toArray();
  console.log(`${legacy.length} pessoa(s) da versão 1 encontrada(s).`);

  for (const old of legacy) {
    let gender = 'nao_informado';
    if (FEMALE.includes(old.relationship)) gender = 'feminino';
    if (MALE.includes(old.relationship)) gender = 'masculino';
    const birthDate = old.birthDate ? new Date(old.birthDate).toISOString().slice(0, 10) : null;
    const notes = `Parentesco na versão 1: ${old.relationship} (${old.relationshipType ?? 'biológica'}).`;
    console.log(`- ${old.name}: ${notes}`);

    if (confirmed) {
      const now = new Date();
      await Member.collection.updateOne(
        { _id: old._id },
        {
          $set: { owner: user._id, gender, birthDate, deathDate: null, birthPlace: '', notes, parents: [], partners: [], createdAt: now, updatedAt: now },
          $unset: { relationship: '', relationshipType: '', parentId: '' },
        },
      );
    }
  }
  console.log(confirmed ? 'Migração concluída.' : 'Nada foi gravado. Repita com --confirmar para gravar.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
