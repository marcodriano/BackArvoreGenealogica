import mongoose from 'mongoose';
import { GENDERS, PARENT_TYPES } from '../domain/family.js';

const { ObjectId } = mongoose.Schema.Types;

const memberSchema = new mongoose.Schema(
  {
    owner: { type: ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    gender: { type: String, enum: GENDERS, default: 'nao_informado' },
    // Texto AAAA, AAAA-MM ou AAAA-MM-DD: em genealogia é comum saber só o ano.
    birthDate: { type: String, default: null },
    deathDate: { type: String, default: null },
    birthPlace: { type: String, default: '' },
    notes: { type: String, default: '' },
    // Só pais e cônjuges são gravados. Irmãos, avós, tios e primos são deduzidos.
    parents: [
      {
        _id: false,
        member: { type: ObjectId, ref: 'Member', required: true },
        type: { type: String, enum: PARENT_TYPES, default: 'biologica' },
      },
    ],
    partners: [{ type: ObjectId, ref: 'Member' }],
    expiresAt: { type: Date },
  },
  { timestamps: true },
);

memberSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

memberSchema.methods.toPublic = function toPublic() {
  return {
    id: this.id,
    name: this.name,
    gender: this.gender,
    birthDate: this.birthDate,
    deathDate: this.deathDate,
    birthPlace: this.birthPlace,
    notes: this.notes,
    parents: this.parents.map((parent) => ({ id: parent.member.toString(), type: parent.type })),
    partners: this.partners.map((partner) => partner.toString()),
  };
};

export const Member = mongoose.model('Member', memberSchema);
