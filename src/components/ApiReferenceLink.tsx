import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';

import {useSiteLinks} from '@site/src/lib/siteLinks';

interface Props {
  /** Optional path inside the Dokka site, relative to the localized API reference root. */
  path?: string;
  children?: ReactNode;
}

/**
 * Link to the Dokka API reference published by the Obfaryn repository, in the current locale.
 * Use this instead of hard-coding the URL in Markdown so a domain change stays in site.config.ts.
 */
export default function ApiReferenceLink({path = '', children}: Props): ReactNode {
  const {apiReferenceUrl} = useSiteLinks();
  return <Link href={apiReferenceUrl + path.replace(/^\/+/, '')}>{children ?? 'API Reference'}</Link>;
}
