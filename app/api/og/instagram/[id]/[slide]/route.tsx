import { ImageResponse } from "next/og";
import { type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { htmlToInstagramSlides } from "@/lib/formatters/html-to-instagram";

export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; slide: string }> }
) {
  const { id, slide } = await params;
  const slideIdx = parseInt(slide, 10);

  const supabase = await createClient();
  const [{ data: post }, { data: settings }] = await Promise.all([
    supabase.from("posts").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("settings")
      .select("blog_author_name")
      .eq("user_id", (await supabase.auth.getUser()).data.user?.id ?? "")
      .maybeSingle(),
  ]);
  if (!post) return new Response("Not found", { status: 404 });

  const slides = htmlToInstagramSlides(post.content_html, {
    title: post.title || "Untitled",
    subtitle: post.subtitle,
    authorName: settings?.blog_author_name ?? undefined,
  });
  const s = slides[slideIdx];
  if (!s) return new Response("Not found", { status: 404 });

  const isCover = s.kind === "cover";
  const isOutro = s.kind === "outro";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: isCover
            ? "linear-gradient(135deg, #18181b 0%, #3f3f46 100%)"
            : isOutro
              ? "linear-gradient(135deg, #fafafa 0%, #e4e4e7 100%)"
              : "#ffffff",
          color: isCover ? "#fafafa" : "#18181b",
          padding: 72,
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        {/* Header band */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 22,
            opacity: 0.6,
            marginBottom: "auto",
          }}
        >
          <span>{settings?.blog_author_name ?? "Essay"}</span>
          <span>{slideIdx + 1} / {slides.length}</span>
        </div>

        {/* Body */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: isCover || isOutro ? "center" : "flex-start",
            textAlign: isCover || isOutro ? "center" : "left",
            flex: 1,
          }}
        >
          {s.heading && (
            <div
              style={{
                fontSize: isCover ? 76 : isOutro ? 60 : 44,
                fontWeight: 700,
                lineHeight: 1.15,
                letterSpacing: "-0.02em",
                marginBottom: s.body ? 28 : 0,
              }}
            >
              {s.heading}
            </div>
          )}
          {s.body && (
            <div
              style={{
                fontSize: isCover ? 36 : 34,
                lineHeight: 1.4,
                fontWeight: 400,
                opacity: isCover ? 0.85 : 0.95,
              }}
            >
              {s.body}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            fontSize: 22,
            opacity: 0.55,
            marginTop: "auto",
          }}
        >
          <span>{isOutro ? "Link in bio" : ""}</span>
          <span>→</span>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1350,
    }
  );
}
