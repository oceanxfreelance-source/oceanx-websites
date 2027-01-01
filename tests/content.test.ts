import { describe, expect, it } from "vitest";
import { COLLECTION_MAP, contentSchema, videoSource } from "@/lib/site/collections";

describe("videoSource", () => {
  it("understands YouTube links and uploaded files", () => {
    for (const url of ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3", "https://youtu.be/dQw4w9WgXcQ?si=x", "https://m.youtube.com/shorts/dQw4w9WgXcQ"]) expect(videoSource(url)).toEqual({ kind: "youtube", id: "dQw4w9WgXcQ" });
    expect(videoSource("https://files.test/a/clip.mp4")).toEqual({ kind: "file", url: "https://files.test/a/clip.mp4" });
  });
  it("refuses everything else", () => {
    for (const url of ["", "javascript:alert(1)", "https://evil.test/watch?v=dQw4w9WgXcQ", "https://youtube.com/watch?v=\"><script>", "https://files.test/page", "http://files.test/a.mp4"]) expect(videoSource(url)).toBeNull();
  });
});

describe("gallery items", () => {
  const schema = contentSchema(COLLECTION_MAP.get("gallery")!);
  it("need a photo or a video", () => {
    expect(schema.safeParse({ title: "Empty" }).success).toBe(false);
    expect(schema.safeParse({ video: "https://youtu.be/dQw4w9WgXcQ" }).success).toBe(true);
    expect(schema.safeParse({ image: "https://files.test/a.jpg" }).success).toBe(true);
  });
  it("only allow files for the banner video", () => {
    const hero = contentSchema(COLLECTION_MAP.get("hero")!);
    expect(hero.safeParse({ headline: "Hi", video: "https://youtu.be/dQw4w9WgXcQ" }).success).toBe(false);
    expect(hero.safeParse({ headline: "Hi", video: "https://files.test/a.webm" }).success).toBe(true);
  });
});
