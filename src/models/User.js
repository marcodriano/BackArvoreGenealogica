import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    // Visitantes não têm e-mail nem senha.
    email: { type: String, lowercase: true, trim: true },
    passwordHash: { type: String, select: false },
    isGuest: { type: Boolean, default: false },
    // Pessoa a partir da qual os parentescos são calculados na tela.
    focusMember: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', default: null },
    // Só para visitantes: o MongoDB apaga o documento quando a data chega.
    expiresAt: { type: Date },
  },
  { timestamps: true },
);

userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string' } } });
userSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

userSchema.statics.hashPassword = (password) => bcrypt.hash(password, 10);

userSchema.methods.checkPassword = function checkPassword(password) {
  return bcrypt.compare(password, this.passwordHash);
};

userSchema.methods.toPublic = function toPublic() {
  return {
    id: this.id,
    name: this.name,
    email: this.email ?? null,
    isGuest: this.isGuest,
    focusMember: this.focusMember?.toString() ?? null,
    expiresAt: this.expiresAt ?? null,
  };
};

export const User = mongoose.model('User', userSchema);
