const activeProfile = window.appProfile;
const primaryBranch = activeProfile.contact.branches[0] || {};
window.companyConfig = {
  companyName: activeProfile.companyName,
  applicationName: activeProfile.productName,
  branch: {
    code: primaryBranch.code || activeProfile.quotePrefix,
    name: primaryBranch.name || activeProfile.companyName,
    city: primaryBranch.city || "",
    state: primaryBranch.state || "",
    country: primaryBranch.country || activeProfile.country,
    address: primaryBranch.address || "",
    phone: primaryBranch.phone || activeProfile.contact.phone || "",
    email: primaryBranch.email || activeProfile.contact.email || ""
  },
  currency: activeProfile.currency,
  primaryLanguage: activeProfile.defaultLocale.split("-")[0],
  secondaryLanguage: activeProfile.supportedLocales[1]?.split("-")[0] || null,
  timezone: activeProfile.timezone,
  logo: activeProfile.branding.logo.replace(/^assets\//, ""),
  website: activeProfile.contact.website || "",
  mapsUrl: primaryBranch.mapsUrl || "",
  colors: activeProfile.branding.colors
};
document.title = activeProfile.productName;
