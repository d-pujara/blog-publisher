// Substack adapter — Substack has no public write API, but every publication
// has a unique post-by-email address (Settings → Publishing → Email to publish).
// We send the post as a styled HTML email via Resend, which lands as a draft
// in your Substack queue.

import { Resend } from "resend";

export interface SubstackPublishInput {
  toEmail: string; // your unique Substack post-by-email
  fromEmail: string; // a verified Resend sender
  title: string;
  subtitle?: string | null;
  contentHtml: string;
  coverImageUrl?: string | null;
}

export interface SubstackPublishResult {
  messageId: string;
}

function wrapHtml(opts: SubstackPublishInput): string {
  const cover = opts.coverImageUrl
    ? `<p><img src="${opts.coverImageUrl}" alt="" style="max-width:100%;height:auto;border-radius:8px"/></p>`
    : "";
  const subtitle = opts.subtitle
    ? `<p style="font-size:1.1rem;color:#555;margin-top:-0.5rem">${opts.subtitle}</p>`
    : "";
  return `<!doctype html><html><body style="font-family:Georgia,serif;max-width:680px;margin:0 auto;line-height:1.6;color:#222">
${cover}
<h1 style="font-size:2rem;line-height:1.2">${opts.title}</h1>
${subtitle}
${opts.contentHtml}
</body></html>`;
}

export async function publishToSubstack(
  input: SubstackPublishInput,
  apiKey: string
): Promise<SubstackPublishResult> {
  const resend = new Resend(apiKey);
  const html = wrapHtml(input);
  const { data, error } = await resend.emails.send({
    from: input.fromEmail,
    to: [input.toEmail],
    subject: input.title,
    html,
  });
  if (error) throw new Error(`Substack email failed: ${error.message}`);
  return { messageId: data?.id ?? "" };
}
