import { Schema } from "mongoose";

export interface BilingualText {
  en: string;
  ml: string;
}

export const bilingualTextSchema = new Schema<BilingualText>(
  {
    en: { type: String, trim: true, default: "" },
    ml: { type: String, trim: true, default: "" },
  },
  { _id: false, strict: true },
);

export const bilingualRequiredSchema = new Schema<BilingualText>(
  {
    en: { type: String, trim: true, required: true },
    ml: { type: String, trim: true, default: "" },
  },
  { _id: false, strict: true },
);
