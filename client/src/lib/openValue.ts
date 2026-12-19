/** Selecting a campaign value is a real document navigation, so every value starts from a clean state (stage 01, top). */
export const valueHref = (slug: string) => `/vision/${slug}`;

export function openCampaignValue(slug: string) {
  if (!/^[a-z0-9-]+$/.test(slug)) return;
  window.location.assign(valueHref(slug));
}
