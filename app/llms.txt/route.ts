import { MAX_API_CODE_LENGTH, MIN_API_CODE_LENGTH } from "@/lib/api-code";
import { getSeoBaseUrl, siteDescription, siteName } from "@/lib/seo";

export const dynamic = "force-static";

export function GET() {
  const baseUrl = getSeoBaseUrl();
  const body = `# ${siteName}

> ${siteDescription}

## What this site does

- Shortens URLs into shareable codes.
- Generates QR codes for each short link.
- Shows redirect and scan statistics.
- Supports Polish and English.

## Important pages

- ${baseUrl}/
- ${baseUrl}/history
- ${baseUrl}/privacy
- ${baseUrl}/stats/{publicId}
- ${baseUrl}/{code} (links made on the website)
- ${baseUrl}/a/{code} (links made with the API)

## API: create a short link

Endpoint: ${baseUrl}/api/links
Methods: POST with a JSON body, or GET with query parameters. No API key is needed.

Every call creates a new link: ${baseUrl}/a/{code}. The API cannot create links outside /a/.

Parameters:

- url (required): the http or https address to shorten, up to 2048 characters. URL-encode it in GET requests.
- length (optional): code length from ${MIN_API_CODE_LENGTH} to ${MAX_API_CODE_LENGTH}, default ${MIN_API_CODE_LENGTH}. The code may be longer when no free code of that length is found.
- expiresAt (optional): a future ISO 8601 date and time, for example 2030-01-31T12:00:00Z. Without it the link does not expire.
- message (optional): text of up to 500 characters shown to visitors before the redirect.

Codes are random letters and digits, and upper and lower case differ. Custom codes are not supported.

POST example:

\`\`\`
curl -X POST ${baseUrl}/api/links \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com/page","length":8}'
\`\`\`

GET example:

\`\`\`
curl "${baseUrl}/api/links?url=https%3A%2F%2Fexample.com%2Fpage&length=8"
\`\`\`

Response (201 for POST, 200 for GET):

\`\`\`
{
  "code": "aB3dE9xZ",
  "url": "https://example.com/page",
  "shortUrl": "${baseUrl}/a/aB3dE9xZ",
  "qrUrl": "${baseUrl}/api/qr/a/aB3dE9xZ",
  "statsUrl": "${baseUrl}/stats/{publicId}",
  "createdAt": "2030-01-01T12:00:00.000Z",
  "expiresAt": null
}
\`\`\`

- shortUrl: the link to share.
- qrUrl: the QR code as SVG. Add ?format=jpg for a JPG.
- statsUrl: private statistics. Give it only to the person who asked for the link. It is not returned again.

Errors return JSON with an "error" text:

- 400: a parameter is missing or not valid. Fix it before trying again.
- 429: more than 5 links in 30 seconds from one IP address. Wait the number of seconds in the Retry-After header.
- 500: the link was not created because of a server error.

## Notes for automated consumers

- Prefer POST. GET also creates a link each time, so do not prefetch or repeat it.
- Public stats are available only through the app's own endpoints.
- Sitemap: ${baseUrl}/sitemap.xml
- Robots: ${baseUrl}/robots.txt

## Contact

Use the privacy page for site operator details.
`;

  return new Response(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=3600",
    },
  });
}