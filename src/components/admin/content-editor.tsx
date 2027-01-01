"use client";

import { ArrowDown, ArrowUp, Film, ImagePlus, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/app/action-button";
import type { ActionResult } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { type Collection, type ContentData, type Field, safeUrl, videoSource } from "@/lib/site/collections";
import { createClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";
import { confirmSamples, moveContent, registerMedia, removeContent, saveContent, toggleCustomerEditing, undoRemoveContent } from "@/server/actions/websites";

export type Media = { id: string; url: string; filename: string };
export type Row = { id: string; data: ContentData; isDraft: boolean; isNew: boolean; removing: boolean; isSample: boolean };
const VIDEO_TYPES = "video/mp4,video/webm,video/quicktime";
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Uploads straight to storage, where file type, size and ownership are enforced. */
export async function uploadPhoto(website: string, file: File, bucket: "customer-logos" | "website-images" | "website-galleries"): Promise<string> {
  const ext = TYPES[file.type];
  const limit = bucket === "customer-logos" ? 2 : 8;
  if (!ext) throw new Error("Use a JPG, PNG or WebP photo.");
  if (file.size > limit * 1024 * 1024) throw new Error(`Choose a file smaller than ${limit} MB.`);
  const path = `${website}/${crypto.randomUUID()}.${ext}`;
  const { error } = await createClient().storage.from(bucket).upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) throw new Error("The photo could not be uploaded. Please try again.");
  const saved = await registerMedia(website, { bucket, path, filename: file.name });
  if (!saved.ok) throw new Error(saved.error);
  return saved.link!;
}

/** iPhones record HEVC by default, which many browsers cannot play. The codec name sits near the start or end of the file. */
async function isHevc(file: File) {
  const edge = 4 * 1024 * 1024;
  const text = new TextDecoder("latin1").decode(await new Blob([file.slice(0, edge), file.slice(-edge)]).arrayBuffer());
  return /hvc1|hev1|dvh1/.test(text);
}

export async function uploadVideo(website: string, file: File, limitMb: number): Promise<string> {
  const ext = file.type === "video/webm" ? "webm" : ["video/mp4", "video/quicktime"].includes(file.type) ? "mp4" : null;
  if (!ext) throw new Error("Use an MP4 or WebM video.");
  if (file.size > limitMb * 1024 * 1024) throw new Error(`Choose a video smaller than ${limitMb} MB${limitMb >= 50 ? ", or put it on YouTube and paste the link" : ""}.`);
  if (await isHevc(file)) throw new Error("This iPhone video format does not play on every phone. In Settings, Camera, Formats choose Most Compatible and record again, or put the video on YouTube and paste the link.");
  const type = `video/${ext}`;
  const path = `${website}/${crypto.randomUUID()}.${ext}`;
  const { error } = await createClient().storage.from("website-videos").upload(path, new File([file], `video.${ext}`, { type }), { contentType: type, cacheControl: "31536000" });
  if (error) throw new Error(/row-level security/i.test(error.message) ? "You can keep up to 10 videos. Delete one you no longer use first." : "The video could not be uploaded. Please try again.");
  const saved = await registerMedia(website, { bucket: "website-videos", path, filename: file.name });
  if (!saved.ok) throw new Error(saved.error);
  return saved.link!;
}

/** next/image only serves hosts we trust, so previews of other links fall back to a plain image. */
export function Thumb({ src, className }: { src: string; className?: string }) {
  const clip = videoSource(src);
  const url = clip?.kind === "youtube" ? `https://i.ytimg.com/vi/${clip.id}/mqdefault.jpg` : safeUrl(src);
  if (clip?.kind === "file") return <div className={cn("relative shrink-0 overflow-hidden rounded-md bg-muted", className)}><video src={`${clip.url}#t=0.1`} muted playsInline preload="metadata" aria-hidden tabIndex={-1} className="size-full object-cover" /><Film className="absolute bottom-1 right-1 size-4 text-white drop-shadow" aria-hidden /></div>;
  return <div className={cn("relative shrink-0 overflow-hidden rounded-md bg-muted", className)}>{url && <Image src={url} alt="" fill sizes="160px" className="object-cover" unoptimized />}</div>;
}

/** Photo or video field: upload a file, reuse an earlier upload, or paste a link. */
function MediaInput({ id, value, onChange, media: all, upload, video, youtube, invalid }: { id: string; value: string; onChange: (v: string) => void; media: Media[]; upload: (file: File) => Promise<string>; video: boolean; youtube?: boolean; invalid: boolean }) {
  const media = all.filter((m) => (videoSource(m.url) !== null) === video);
  const kind = video ? "video" : "photo";
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try { onChange(await upload(file)); } catch (e) { toast.error(e instanceof Error ? e.message : `The ${kind} could not be uploaded.`, { duration: 9000 }); }
    setBusy(false);
  };
  return (
    <div className="flex gap-3">
      <Thumb src={value} className="size-20" />
      <div className="grid min-w-0 flex-1 gap-2">
        <div className="flex flex-wrap gap-2"><input ref={input} type="file" aria-label={`Upload ${kind}`} accept={video ? VIDEO_TYPES : Object.keys(TYPES).join(",")} className="sr-only" tabIndex={-1} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} /><Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => input.current?.click()}>{video ? <Film aria-hidden /> : <ImagePlus aria-hidden />}{busy ? (video ? "Uploading, keep this open" : "Uploading") : `Upload ${kind}`}</Button>{media.length > 0 && <Button type="button" size="sm" variant="ghost" aria-expanded={picking} onClick={() => setPicking(!picking)}>Use an uploaded {kind}</Button>}{value && <Button type="button" size="sm" variant="ghost" onClick={() => onChange("")}>Remove</Button>}</div>
        <Input id={id} value={value} aria-invalid={invalid} onChange={(e) => onChange(e.target.value)} placeholder={youtube ? "Or paste a YouTube link" : `Or paste ${video ? "a video" : "an image"} link`} />
        {picking && <div className="flex max-h-44 flex-wrap gap-2 overflow-y-auto">{media.map((m) => <button key={m.id} type="button" aria-label={`Use ${m.filename}`} onClick={() => { onChange(m.url); setPicking(false); }} className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"><Thumb src={m.url} className="size-16" /></button>)}</div>}
      </div>
    </div>
  );
}

function ItemForm({ website, collection, row, media, onDone }: { website: string; collection: Collection; row: Row | null; media: Media[]; onDone: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(collection.fields.map((f) => { const v = row?.data[f.name]; return [f.name, Array.isArray(v) ? v.join("\n") : v ?? ""]; })));
  const set = (name: string) => (v: string) => setValues((old) => ({ ...old, [name]: v }));
  const errors = result && !result.ok ? result.fieldErrors ?? {} : {};
  const control = (f: Field) => {
    const shared = { id: `c-${f.name}`, value: values[f.name], "aria-invalid": Boolean(errors[f.name]), onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(f.name)(e.target.value) };
    if (f.type === "image" || f.type === "video") {
      const video = f.type === "video";
      const bucket = f.name === "logo" ? "customer-logos" : collection.key === "gallery" ? "website-galleries" : "website-images";
      return <MediaInput id={shared.id} value={values[f.name]} onChange={set(f.name)} media={media} video={video} youtube={f.youtube} upload={(file) => (video ? uploadVideo(website, file, f.youtube ? 50 : 15) : uploadPhoto(website, file, bucket))} invalid={shared["aria-invalid"]} />;
    }
    if (f.type === "textarea" || f.type === "list") return <Textarea rows={f.type === "list" || (f.max ?? 0) > 500 ? 6 : 3} {...shared} />;
    return <Input type={f.type === "email" || f.type === "tel" || f.type === "url" ? f.type : "text"} {...shared} />;
  };
  const save = () => start(async () => {
    const input = Object.fromEntries(collection.fields.map((f) => [f.name, f.type === "list" ? values[f.name].split("\n") : values[f.name]]));
    const r = await saveContent(website, collection.key, row?.id ?? null, input).catch((): ActionResult => ({ ok: false, error: "Could not reach the server. Your text is still here, so try again." }));
    setResult(r);
    if (!r.ok) return;
    toast.success("Draft saved. Publish when you are ready.");
    router.refresh();
    onDone();
  });
  return (
    <form noValidate className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
      {collection.fields.map((f) => <div key={f.name} className="grid gap-1.5"><label htmlFor={`c-${f.name}`} className="text-sm font-medium">{f.label}{f.required && <span className="font-normal text-muted-foreground"> (required)</span>}</label>{control(f)}{errors[f.name] ? <p className="text-sm text-destructive">{errors[f.name]}</p> : f.hint && <p className="text-sm text-muted-foreground">{f.hint}</p>}</div>)}
      {result && !result.ok && <p role="alert" className="rounded-md bg-destructive/8 px-3 py-2 text-sm text-destructive">{result.error}</p>}
      <div><Button disabled={pending}>{pending ? "Saving" : "Save draft"}</Button></div>
    </form>
  );
}

const Tag = ({ children }: { children: string }) => <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium">{children}</span>;
const summary = (c: Collection, d: ContentData) => String(d.title || d.headline || d.name || d.phone || d.email || d.note || (Array.isArray(d.features) ? d.features[0] : "") || c.item[0].toUpperCase() + c.item.slice(1));

export function CollectionEditor({ website, collection, rows, media, editable, isDemo, owner = false }: { website: string; collection: Collection; rows: Row[]; media: Media[]; editable: boolean; isDemo: boolean; owner?: boolean }) {
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const hasImage = collection.fields.some((f) => f.type === "image");
  const samples = rows.some((r) => r.isSample && !r.isDraft && !r.removing);
  return (
    <section className="rounded-xl border bg-card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">{collection.label}</h2>
        <div className="flex flex-wrap gap-2">
          {!isDemo && !owner && <ActionButton variant="ghost" size="sm" action={toggleCustomerEditing.bind(null, website, collection.key)}>Customer editing: {editable ? "on" : "off"}</ActionButton>}
          {samples && !isDemo && !owner && <ActionButton variant="outline" size="sm" action={confirmSamples.bind(null, website, collection.key)} confirm={{ title: "Keep this sample content?", description: "Only do this if the sample text, photos and prices are true for this business. It will count as real content.", label: "Yes, it is correct" }}>Sample is correct</ActionButton>}
          {(!collection.singleton || rows.length === 0) && <Button size="sm" onClick={() => setEditing("new")}><Plus aria-hidden />Add {collection.item.toLowerCase()}</Button>}
        </div>
      </div>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">Nothing here yet.</p> : (
        <ul className="-my-2 divide-y">{rows.map((r, i) => (
          <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            {hasImage && <Thumb src={String(r.data.image || r.data.logo || r.data.video || "")} className="size-12" />}
            <div className="min-w-0 flex-1 basis-40"><p className={cn("truncate text-sm font-medium", r.removing && "text-muted-foreground line-through")}>{summary(collection, r.data)}</p><p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">{r.data.price && <span>{r.data.price}</span>}{r.removing ? <Tag>Removed on publish</Tag> : r.isNew ? <Tag>New, not live</Tag> : r.isDraft ? <Tag>Edited, not live</Tag> : r.isSample && !isDemo && <Tag>{owner ? "Sample, please replace" : "Sample"}</Tag>}</p></div>
            <div className="flex">{r.removing ? <ActionButton variant="ghost" size="sm" action={undoRemoveContent.bind(null, website, r.id)}><Undo2 aria-hidden />Keep</ActionButton> : <>
              {!collection.singleton && <><ActionButton variant="ghost" size="icon" aria-label={`Move ${summary(collection, r.data)} up`} disabled={i === 0} action={moveContent.bind(null, website, r.id, -1)}><ArrowUp /></ActionButton><ActionButton variant="ghost" size="icon" aria-label={`Move ${summary(collection, r.data)} down`} disabled={i === rows.length - 1} action={moveContent.bind(null, website, r.id, 1)}><ArrowDown /></ActionButton></>}
              <Button variant={owner ? "outline" : "ghost"} size={owner ? "sm" : "icon"} aria-label={`Edit ${summary(collection, r.data)}`} onClick={() => setEditing(r)}><Pencil aria-hidden />{owner && "Edit"}</Button>
              {!collection.singleton && <ActionButton variant="ghost" size="icon" aria-label={`Remove ${summary(collection, r.data)}`} action={removeContent.bind(null, website, r.id)}><Trash2 /></ActionButton>}</>}</div>
          </li>))}</ul>
      )}
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>{editing === "new" ? `Add ${collection.item.toLowerCase()}` : `Edit ${collection.item.toLowerCase()}`}</DialogTitle><DialogDescription>Saved as a draft until you publish.</DialogDescription></DialogHeader>{editing !== null && <ItemForm website={website} collection={collection} row={editing === "new" ? null : editing} media={media} onDone={() => setEditing(null)} />}</DialogContent></Dialog>
    </section>
  );
}

export function PhotoUploader({ website }: { website: string }) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const add = async (files: File[]) => {
    setBusy(true);
    let done = 0;
    for (const file of files) try { await (file.type.startsWith("video/") ? uploadVideo(website, file, 50) : uploadPhoto(website, file, "website-images")); done++; } catch (e) { toast.error(`${file.name}: ${e instanceof Error ? e.message : "upload failed"}`); }
    if (done) toast.success(`${done} ${done === 1 ? "file" : "files"} uploaded`);
    setBusy(false);
    router.refresh();
  };
  return <><input ref={input} type="file" multiple aria-label="Upload photos and videos" accept={`${Object.keys(TYPES).join(",")},${VIDEO_TYPES}`} className="sr-only" tabIndex={-1} onChange={(e) => { void add([...(e.target.files ?? [])]); e.target.value = ""; }} /><Button size="sm" disabled={busy} onClick={() => input.current?.click()}><ImagePlus aria-hidden />{busy ? "Uploading, keep this open" : "Upload"}</Button></>;
}
