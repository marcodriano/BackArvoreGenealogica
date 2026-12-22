import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Member } from '../models/Member.js';
import { User } from '../models/User.js';
import { HttpError } from '../utils/HttpError.js';
import { buildDemoFamily } from './demoFamily.js';

const GUEST_HOURS = 24;

// Comparado quando o e-mail não existe, para o tempo de resposta não revelar isso.
const DUMMY_HASH = bcrypt.hashSync('conta-inexistente', 10);

function createSession(user) {
  const token = jwt.sign({}, env.jwtSecret, {
    subject: user.id,
    expiresIn: user.isGuest ? `${GUEST_HOURS}h` : '7d',
  });
  return { token, user: user.toPublic() };
}

export async function register({ name, email, password }) {
  try {
    const user = await User.create({ name, email, passwordHash: await User.hashPassword(password) });
    return createSession(user);
  } catch (error) {
    if (error.code === 11000) throw new HttpError(409, 'Já existe uma conta com este e-mail.');
    throw error;
  }
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const matches = user ? await user.checkPassword(password) : await bcrypt.compare(password, DUMMY_HASH);
  if (!user || !matches) throw new HttpError(401, 'E-mail ou senha incorretos.');
  return createSession(user);
}

/** Cada visitante recebe uma cópia própria da família de exemplo, apagada em 24 horas. */
export async function createGuest() {
  const expiresAt = new Date(Date.now() + GUEST_HOURS * 60 * 60 * 1000);
  const user = new User({ name: 'Visitante', isGuest: true, expiresAt });
  const { members, focusMember } = buildDemoFamily(user._id, expiresAt);
  user.focusMember = focusMember;
  await user.save();
  await Member.insertMany(members);
  return createSession(user);
}

export async function deleteAccount(user, password) {
  if (!user.isGuest) {
    const withHash = await User.findById(user._id).select('+passwordHash');
    if (!password || !(await withHash.checkPassword(password))) {
      throw new HttpError(403, 'Senha incorreta.');
    }
  }
  await Member.deleteMany({ owner: user._id });
  await User.deleteOne({ _id: user._id });
}
