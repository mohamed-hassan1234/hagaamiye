import mongoose, { Schema, type Model } from 'mongoose';

type AnyDoc = { [k: string]: any };
type AnyModel = Model<AnyDoc>;
function model(name: string, schema: Schema<any>): AnyModel {
  return (mongoose.models[name] as AnyModel) ?? mongoose.model(name, schema);
}

export const ROLES = ['super_admin', 'admin', 'editor', 'media_manager', 'viewer'] as const;
export type Role = (typeof ROLES)[number];

const userSchema = new Schema<any>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 200 },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'viewer' },
    active: { type: Boolean, default: true },
    lastLoginAt: Date,
    failedLogins: { type: Number, default: 0 },
    lockedUntil: Date,
  },
  { timestamps: true },
);
export type UserDoc = Record<string, any> & { _id: mongoose.Types.ObjectId };
export const User = model('User', userSchema);

const sessionSchema = new Schema<any>(
  {
    tokenHash: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    csrfToken: { type: String, required: true },
    userAgent: { type: String, default: '' },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export type SessionDoc = Record<string, any> & { _id: mongoose.Types.ObjectId };
export const Session = model('Session', sessionSchema);

const translationSchema = new Schema<any>(
  {
    key: { type: String, required: true, unique: true, trim: true, maxlength: 100 },
    so: { type: String, default: '' },
    en: { type: String, default: '' },
  },
  { timestamps: true },
);
export type TranslationDoc = Record<string, any> & { _id: mongoose.Types.ObjectId };
export const Translation = model('Translation', translationSchema);

const feedbackSchema = new Schema<any>(
  {
    valueSlug: { type: String, default: '', index: true },
    message: { type: String, required: true, maxlength: 2000 },
    lang: { type: String, enum: ['so', 'en'], default: 'so' },
    status: { type: String, enum: ['new', 'read', 'archived'], default: 'new', index: true },
  },
  { timestamps: true },
);
feedbackSchema.index({ createdAt: -1 });
export type FeedbackDoc = Record<string, any> & { _id: mongoose.Types.ObjectId };
export const Feedback = model('Feedback', feedbackSchema);

const analyticsSchema = new Schema<any>(
  {
    date: { type: String, required: true }, // YYYY-MM-DD (UTC)
    event: { type: String, required: true, default: 'pageview' },
    path: { type: String, required: true, default: '/' },
    count: { type: Number, default: 0 },
  },
  { timestamps: false },
);
analyticsSchema.index({ date: 1, event: 1, path: 1 }, { unique: true });
export type AnalyticsDailyDoc = Record<string, any> & { _id: mongoose.Types.ObjectId };
export const AnalyticsDaily = model('AnalyticsDaily', analyticsSchema);

const activitySchema = new Schema<any>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    userEmail: { type: String, default: '' },
    action: { type: String, required: true },
    entityType: { type: String, default: '' },
    entityId: { type: String, default: '' },
    summary: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
activitySchema.index({ createdAt: -1 });
export type ActivityLogDoc = Record<string, any> & { _id: mongoose.Types.ObjectId };
export const ActivityLog = model('ActivityLog', activitySchema);
