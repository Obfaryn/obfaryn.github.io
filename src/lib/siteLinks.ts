import useDocusaurusContext from '@docusaurus/useDocusaurusContext';

/** External URLs defined once in site.config.ts and passed through `customFields`. */
export interface SiteLinks {
  apiReferenceUrl: string;
  releasesUrl: string;
  repositoryUrl: string;
  organizationUrl: string;
  mavenCentralUrl: string;
  issuesUrl: string;
  websiteRepositoryUrl: string;
  maintainerName: string;
  maintainerUrl: string;
}

export function useSiteLinks(): SiteLinks {
  const {siteConfig} = useDocusaurusContext();
  return siteConfig.customFields as unknown as SiteLinks;
}
