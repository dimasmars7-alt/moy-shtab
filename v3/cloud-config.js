// Public-only configuration for the *separate* personal Supabase project.
// Never paste a service_role key here. The project used for work content must remain separate.
export const lifeCloudConfig=Object.freeze({
  url:"https://gqdxuqlzcgkzswjgjjnn.supabase.co",
  publishableKey:"sb_publishable_DZMJriOejYV1EbcbC6j2Dw_xBeYGqq0"
});
export function lifeCloudConfigured(){
  return /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(lifeCloudConfig.url) &&
    /^(sb_publishable_|eyJ)/.test(lifeCloudConfig.publishableKey);
}
