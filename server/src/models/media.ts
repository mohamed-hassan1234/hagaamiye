import mongoose, { Schema, type Model } from 'mongoose';

const L = { so: { type: String, default: '' }, en: { type: String, default: '' } };

type AnyDoc = { [k: string]: any };
type AnyModel = Model<AnyDoc>;
function model(name: string, schema: Schema<any>): AnyModel {
  return (mongoose.models[name] as AnyModel) ?? mongoose.model(name, schema);
}

/* ---------------- MediaAsset (images + documents) ---------------- */
const variantSchema = new Schema<any>(
  { width: Number, height: Number, format: String, key: String, size: Number },
  { _id: false },
);
const mediaAssetSchema = new Schema<any>(
  {
    kind: { type: String, enum: ['image', 'document', 'audio'], required: true, index: true },
    originalName: { type: String, default: '' },
    mime: { type: String, required: true },
    size: { type: Number, default: 0 },
    width: Number,
    height: Number,
    originalKey: { type: String, required: true },
    variants: { type: [variantSchema], default: [] },
    alt: L,
    focalX: { type: Number, default: 50, min: 0, max: 100 },
    focalY: { type: Number, default: 50, min: 0, max: 100 },
    dominantColor: { type: String, default: '' },
    tags: { type: [String], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);
mediaAssetSchema.index({ originalName: 'text', tags: 'text' });
mediaAssetSchema.index({ createdAt: -1 });
export type MediaAssetDoc = Record<string, any> & { _id: mongoose.Types.ObjectId };
export const MediaAsset = model('MediaAsset', mediaAssetSchema);

/* ---------------- Video ---------------- */
const renditionSchema = new Schema<any>(
  { label: String, width: Number, height: Number, key: String, size: Number, bitrate: Number },
  { _id: false },
);
const captionSchema = new Schema<any>({ lang: String, label: String, key: String }, { _id: false });
const videoSchema = new Schema<any>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9-]+$/ },
    title: L,
    description: L,
    transcript: L,
    categoryId: { type: Schema.Types.ObjectId, ref: 'VideoCategory', default: null, index: true },
    tags: { type: [String], default: [] },
    status: { type: String, enum: ['uploading', 'processing', 'ready', 'failed'], default: 'processing', index: true },
    publishState: { type: String, enum: ['draft', 'published', 'scheduled', 'archived'], default: 'draft', index: true },
    publishAt: { type: Date, default: null },
    featured: { type: Boolean, default: false, index: true },
    order: { type: Number, default: 0 },
    originalName: { type: String, default: '' },
    sourceKey: { type: String, default: '' },
    sourceSize: { type: Number, default: 0 },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    duration: { type: Number, default: 0 },
    orientation: { type: String, enum: ['horizontal', 'vertical', 'square'], default: 'horizontal', index: true },
    aspectRatio: { type: String, default: '16:9' },
    renditions: { type: [renditionSchema], default: [] },
    hlsKey: { type: String, default: '' },
    thumbnailKey: { type: String, default: '' },
    thumbnailVariants: { type: [variantSchema], default: [] },
    customThumbnailMediaId: { type: Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    captions: { type: [captionSchema], default: [] },
    processingProgress: { type: Number, default: 0 },
    processingError: { type: String, default: '' },
    views: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);
videoSchema.index({ 'title.so': 'text', 'title.en': 'text', 'description.so': 'text', 'description.en': 'text', tags: 'text' });
videoSchema.index({ publishState: 1, status: 1, publishAt: 1 });
export type VideoDoc = Record<string, any> & { _id: mongoose.Types.ObjectId };
export const Video = model('Video', videoSchema);

export function videoPublicFilter(now = new Date()) {
  return {
    status: 'ready',
    $or: [{ publishState: 'published' }, { publishState: 'scheduled', publishAt: { $lte: now } }],
  };
}
export function isVideoPublic(v: Pick<VideoDoc, 'status' | 'publishState' | 'publishAt'>, now = new Date()) {
  if (v.status !== 'ready') return false;
  if (v.publishState === 'published') return true;
  return v.publishState === 'scheduled' && !!v.publishAt && v.publishAt <= now;
}

const videoCategorySchema = new Schema<any>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9-]+$/ },
    name: L,
    order: { type: Number, default: 0 },
    visible: { type: Boolean, default: true },
  },
  { timestamps: true },
);
export type VideoCategoryDoc = Record<string, any> & { _id: mongoose.Types.ObjectId };
export const VideoCategory = model('VideoCategory', videoCategorySchema);

const jobSchema = new Schema<any>(
  {
    videoId: { type: Schema.Types.ObjectId, ref: 'Video', required: true, index: true },
    status: { type: String, enum: ['queued', 'running', 'done', 'failed', 'cancelled'], default: 'queued', index: true },
    attempts: { type: Number, default: 0 },
    progress: { type: Number, default: 0 },
    step: { type: String, default: '' },
    error: { type: String, default: '' },
    startedAt: Date,
    finishedAt: Date,
  },
  { timestamps: true },
);
export type VideoProcessingJobDoc = Record<string, any> & { _id: mongoose.Types.ObjectId };
export const VideoProcessingJob = model('VideoProcessingJob', jobSchema);

/* ---------------- Gallery + Posters ---------------- */
const galleryItemSchema = new Schema<any>(
  {
    mediaId: { type: Schema.Types.ObjectId, ref: 'MediaAsset', required: true },
    caption: L,
    order: { type: Number, default: 0, index: true },
    visible: { type: Boolean, default: true },
  },
  { timestamps: true },
);
export type GalleryDoc = Record<string, any> & { _id: mongoose.Types.ObjectId };
export const Gallery = model('Gallery', galleryItemSchema);

const posterSchema = new Schema<any>(
  {
    title: L,
    mediaId: { type: Schema.Types.ObjectId, ref: 'MediaAsset', required: true },
    fileMediaId: { type: Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    order: { type: Number, default: 0, index: true },
    visible: { type: Boolean, default: true },
  },
  { timestamps: true },
);
export type CampaignPosterDoc = Record<string, any> & { _id: mongoose.Types.ObjectId };
export const CampaignPoster = model('CampaignPoster', posterSchema);
