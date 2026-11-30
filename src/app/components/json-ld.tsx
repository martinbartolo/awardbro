import { serializeJsonLd, type StructuredData } from "~/lib/structured-data";

/** Structured data for search engines, rendered on the server into the page's HTML */
export function JsonLd({ data }: { data: StructuredData }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
