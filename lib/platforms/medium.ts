// Medium adapter — uses the Medium Integration Token API.
// Note: Medium stopped issuing new integration tokens in ~2023, but existing
// tokens still work. If the user lacks one, the adapter returns a manual link.

import { htmlToMarkdown } from "@/lib/formatters/html-to-markdown";

export interface MediumPublishInput {
  token: string;
  userId: string;
  title: string;
  contentHtml: string;
  tags: string[];
  canonicalUrl?: string;
}

export interface MediumPublishResult {
  url: string;
  id: string;
}

export async function fetchMediumUserId(token: string): Promise<string> {
  const res = await fetch("https://api.medium.com/v1/me", {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
  });
  if (!res.ok) {
    throw new Error(`Medium /me failed: ${res.status} ${await res.text()}`);
  }
  const json = (await res.json()) as { data: { id: string } };
  return json.data.id;
}

export async function publishToMedium(input: MediumPublishInput): Promise<MediumPublishResult> {
  const markdown = htmlToMarkdown(input.contentHtml);

  const body = {
    title: input.title,
    contentFormat: "markdown" as const,
    content: `# ${input.title}\n\n${markdown}`,
    tags: input.tags.slice(0, 5),
    publishStatus: "draft" as const, // draft is safest; user can promote in Medium UI
    canonicalUrl: input.canonicalUrl,
    notifyFollowers: false,
  };

  const res = await fetch(`https://api.medium.com/v1/users/${input.userId}/posts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new Error(`Medium publish failed: ${res.status} ${await res.text()}`);
  }
  const json = (await res.json()) as { data: { id: string; url: string } };
  return { id: json.data.id, url: json.data.url };
}
