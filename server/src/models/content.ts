import mongoose, { Schema, type Model } from 'mongoose';

/**
 * Every editable piece of content keeps two copies:
 *  - draft:     what editors are working on (admin + live preview)
 *  - published: what the public website shows
 * Publishing copies draft -> published and records a ContentRevision.
 */
const singletonSchema = new Schema<any>(
  {
    draft: { type: Schema.Types.Mixed, required: true },
    published: { type: Schema.Types.Mixed, default: null },
    publishedAt: { type: Date, default: null },
    draftUpdatedAt: { type: Date, default: () => new Date() },
    version: { type: Number, default: 0 },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, minimize: false },
);

export type SingletonDoc = Record<string, any> & { _id: mongoose.Types.ObjectId };

function singleton(name: string, collection: string): Model<{ [k: string]: any }> {
  return (mongoose.models[name] as Model<{ [k: string]: any }>) ?? mongoose.model(name, singletonSchema.clone(), collection);
}

export const SiteSettings = singleton('SiteSettings', 'site_settings');
export const IntroductionSettings = singleton('IntroductionSettings', 'introduction_settings');
export const AnimationSettings = singleton('AnimationSettings', 'animation_settings');
export const CandidateProfile = singleton('CandidateProfile', 'candidate_profiles');
export const VisionPage = singleton('VisionPage', 'vision_pages');

export const SINGLETONS = {
  site: SiteSettings,
  intro: IntroductionSettings,
  animation: AnimationSettings,
  candidate: CandidateProfile,
  vision: VisionPage,
} as const;
export type SingletonKey = keyof typeof SINGLETONS;

/** Campaign value. `draft`/`published` hold the value body incl. chapters (CampaignChapter) and initiatives. */
const campaignValueSchema = new Schema<any>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9-]+$/ },
    order: { type: Number, default: 0, index: true },
    draft: { type: Schema.Types.Mixed, required: true },
    published: { type: Schema.Types.Mixed, default: null },
    publishedAt: { type: Date, default: null },
    draftUpdatedAt: { type: Date, default: () => new Date() },
    version: { type: Number, default: 0 },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, minimize: false },
);
export type CampaignValueDoc = Record<string, any> & { _id: mongoose.Types.ObjectId };
export const CampaignValue: Model<{ [k: string]: any }> = (mongoose.models.CampaignValue as Model<{ [k: string]: any }>) ?? mongoose.model('CampaignValue', campaignValueSchema);

const revisionSchema = new Schema<any>(
  {
    entityType: { type: String, required: true },
    entityId: { type: String, required: true },
    label: { type: String, default: '' },
    action: { type: String, enum: ['publish', 'restore', 'autosave'], default: 'publish' },
    version: { type: Number, default: 0 },
    data: { type: Schema.Types.Mixed, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    createdByEmail: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false }, minimize: false },
);
revisionSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
export type ContentRevisionDoc = Record<string, any> & { _id: mongoose.Types.ObjectId };
export const ContentRevision: Model<{ [k: string]: any }> = (mongoose.models.ContentRevision as Model<{ [k: string]: any }>) ?? mongoose.model('ContentRevision', revisionSchema);
