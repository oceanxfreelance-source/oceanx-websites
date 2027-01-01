"use client";

import { ArrowDown, ArrowUp, Ellipsis, Film, ImageIcon, ImagePlus, Link2, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/app/action-button";
import type { ActionResult } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { type Collection, type ContentData, type Field, safeUrl, videoSource } from "@/lib/site/collections";
import { cn } from "@/lib/utils";
import { confirmSamples, moveContent, prepareUpload, registerMedia, removeContent, saveContent, toggleCustomerEditing, undoRemoveContent } from "@/server/actions/websites";

export type Media = { id: string; url: string; filename: string };
export type Row = { id: string; data: ContentData; isDraft: boolean; isNew: boolean; removing: boolean; isSample: boolean };
const VIDEO_TYPES = "video/mp4,video/webm,video/quicktime";
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** The server approves the file first; it then goes straight to storage, which accepts only that exact type and size. */
async function send(website: string, bucket: string, file: File, type: string): Promise<string> {
  const ticket = await prepareUpload(website, { bucket, type, size: file.size });
  if (!ticket.ok) throw new Error(ticket.error);
  const response = await fetch(ticket.url, { method: "PUT", headers: ticket.headers, body: file.slice(0, file.size, type) }).catch(() => null);
  if (!response?.ok) throw new Error("The upload was interrupted. Check your connection and try again.");
  const saved = await registerMedia(website, { bucket, path: ticket.path, filename: file.name.slice(-200) });
  if (!saved.ok) throw new Error(saved.error);
  return saved.link!;
}

export async function uploadPhoto(website: string, file: File, bucket: "customer-logos" | "website-images" | "website-galleries"): Promise<string> {
  const limit = bucket === "customer-logos" ? 2 : 8;
  if (!TYPES[file.type]) throw new Error("Use a JPG, PNG or WebP photo.");
  if (file.size > limit * 1024 * 1024) throw new Error(`Choose a file smaller than ${limit} MB.`);
  return send(website, bucket, file, file.type);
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
  return send(website, "website-videos", file, `video/${ext}`);
}

/** next/image only serves hosts we trust, so previews of other links fall back to a plain image. */
export function Thumb({ src, className }: { src: string; className?: string }) {
  const clip = videoSource(src);
  const url = clip?.kind === "youtube" ? `https://i.ytimg.com/vi/${clip.id}/mqdefault.jpg` : safeUrl(src);
  if (clip?.kind === "file") return <div className={cn("relative shrink-0 overflow-hidden rounded-md bg-muted", className)}><video src={`${clip.url}#t=0.1`} muted playsInline preload="metadata" aria-hidden tabIndex={-1} className="size-full object-cover" /><Film className="absolute bottom-1 right-1 size-4 text-white drop-shadow" aria-hidden /></div>;
  return <div className={cn("relative shrink-0 overflow-hidden rounded-md bg-muted", className)}>{url ? <Image src={url} alt="" fill sizes="160px" className="object-cover" unoptimized /> : <ImageIcon className="absolute inset-0 m-auto size-5 text-input" aria-hidden />}</div>;
}

/** Photo or video field: upload a file, reuse an earlier upload, or paste a link. */
function MediaInput({ id, value, onChange, media: all, upload, video, youtube, invalid }: { id: string; value: string; onChange: (v: string) => void; media: Media[]; upload: (file: File) => Promise<string>; video: boolean; youtube?: boolean; invalid: boolean }) {
  const media = all.filter((m) => (videoSource(m.url) !== null) === video);
  const kind = video ? "video" : "photo";
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [linking, setLinking] = useState(false);
  const showLink = linking || youtube || invalid;
  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try { onChange(await upload(file)); } catch (e) { toast.error(e instanceof Error ? e.message : `The ${kind} could not be uploaded.`, { duration: 9000 }); }
    setBusy(false);
  };
  return (
    <div className="flex gap-3">
      <Thumb src={value} className="h-20 w-28 max-sm:w-20" />
      <div className="grid min-w-0 flex-1 gap-2">
        <div className="flex flex-wrap gap-2"><input ref={input} type="file" aria-label={`Upload ${kind}`} accept={video ? VIDEO_TYPES : Object.keys(TYPES).join(",")} className="sr-only" tabIndex={-1} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} /><Button type="button" id={showLink ? undefined : id} size="sm" variant="outline" disabled={busy} onClick={() => input.current?.click()}>{video ? <Film aria-hidden /> : <ImagePlus aria-hidden />}{busy ? (video ? "Uploading, keep this open" : "Uploading") : `Upload ${kind}`}</Button>{media.length > 0 && <Button type="button" size="sm" variant="ghost" aria-expanded={picking} onClick={() => setPicking(!picking)}>Use an uploaded {kind}</Button>}{!showLink && <Button type="button" size="sm" variant="ghost" onClick={() => setLinking(true)}><Link2 aria-hidden />Use a link</Button>}{value && <Button type="button" size="sm" variant="ghost" onClick={() => onChange("")}>Remove</Button>}</div>
        {showLink && <Input id={id} value={value} aria-invalid={invalid} onChange={(e) => onChange(e.target.value)} placeholder={youtube ? "Or paste a YouTube link" : `Or paste ${video ? "a video" : "an image"} link`} />}
        {picking && <div className="flex max-h-44 flex-wrap gap-2 overflow-y-auto">{media.map((m) => <button key={m.id} type="button" aria-label={`Use ${m.filename}`} onClick={() => { onChange(m.url); setPicking(false); }} className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"><Thumb src={m.url} className="size-16" /></button>)}</div>}
      </div>
    </div>
  );
}

const LEAVE = "You have changes that are not saved. Leave without saving?";
/** Warns before unsaved typing is lost, both on links inside the page and when the tab closes. */
function useLeaveWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const close = (e: BeforeUnloadEvent) => e.preventDefault();
    const click = (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (link && link.getAttribute("target") !== "_blank" && !window.confirm(LEAVE)) { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener("beforeunload", close);
    document.addEventListener("click", click, true);
    return () => { window.removeEventListener("beforeunload", close); document.removeEventListener("click", click, true); };
  }, [dirty]);
}
/** Short answers sit two to a row; anything that needs room gets the full width. */
const isShort = (f: Field) => ["tel", "email", "url"].includes(f.type) || (f.type === "text" && !f.required && (f.max ?? 200) <= 200 && !["tagline", "map"].includes(f.name));

function ItemForm({ website, collection, row, media, onDone, inline = false }: { website: string; collection: Collection; row: Row | null; media: Media[]; onDone: () => void; inline?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(collection.fields.map((f) => { const v = row?.data[f.name]; return [f.name, Array.isArray(v) ? v.join("\n") : v ?? ""]; })));
  const [dirty, setDirty] = useState(false);
  useLeaveWarning(inline && dirty);
  const set = (name: string) => (v: string) => { setDirty(true); setValues((old) => ({ ...old, [name]: v })); };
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
    setDirty(false);
    toast.success("Draft saved. Publish when you are ready.");
    router.refresh();
    onDone();
  });
  return (
    <form noValidate className="grid gap-5 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save(); }}>
      {collection.fields.map((f) => <div key={f.name} className={cn("grid content-start gap-1.5", !isShort(f) && "sm:col-span-2")}><label htmlFor={`c-${f.name}`} className="text-sm font-medium">{f.label}{f.required && <span className="font-normal text-muted-foreground"> (required)</span>}</label>{control(f)}{errors[f.name] ? <p className="text-sm text-destructive">{errors[f.name]}</p> : f.hint && <p className="text-sm text-muted-foreground">{f.hint}</p>}</div>)}
      {result && !result.ok && <p role="alert" className="sm:col-span-2 rounded-md bg-destructive/8 px-3 py-2 text-sm text-destructive">{result.error}</p>}
      <div className="sm:col-span-2"><Button disabled={pending || (inline && !dirty)}>{pending ? "Saving" : "Save draft"}</Button></div>
    </form>
  );
}

const Tag = ({ children }: { children: string }) => <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium">{children}</span>;
const summary = (c: Collection, d: ContentData) => String(d.title || d.headline || d.name || d.phone || d.email || d.note || (Array.isArray(d.features) ? d.features[0] : "") || c.item[0].toUpperCase() + c.item.slice(1));

export function CollectionEditor(props: EditorProps) {
  return props.owner ? <OwnerCollection {...props} /> : <AdminCollection {...props} />;
}
type EditorProps = { website: string; collection: Collection; rows: Row[]; media: Media[]; editable: boolean; isDemo: boolean; owner?: boolean };

const state = (r: Row) => (r.removing ? "Removed on publish" : r.isNew ? "New, not published" : r.isDraft ? "Edited, not published" : r.isSample ? "Example" : "");
const detail = (d: ContentData) => String(d.role || d.description || "");

function ItemDialog({ website, collection, media, editing, close }: { website: string; collection: Collection; media: Media[]; editing: Row | "new" | null; close: () => void }) {
  return <Dialog open={editing !== null} onOpenChange={(o) => !o && close()}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>{editing === "new" ? `Add ${collection.item.toLowerCase()}` : `Edit ${collection.item.toLowerCase()}`}</DialogTitle><DialogDescription>Saved as a draft until you publish.</DialogDescription></DialogHeader>{editing !== null && <ItemForm website={website} collection={collection} row={editing === "new" ? null : editing} media={media} onDone={close} />}</DialogContent></Dialog>;
}

/** Order and removal live in one small menu, so each row shows a single clear action. */
function ItemMenu({ website, row, name, first, last }: { website: string; row: Row; name: string; first: boolean; last: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (action: () => Promise<ActionResult>) => start(async () => {
    const r = await action().catch((): ActionResult => ({ ok: false, error: "Could not reach the server. Check your connection and try again." }));
    if (!r.ok) return void toast.error(r.error);
    if (r.message) toast.success(r.message);
    router.refresh();
  });
  return <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" disabled={pending} aria-label={`More for ${name}`}><Ellipsis /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem disabled={first} onSelect={() => run(moveContent.bind(null, website, row.id, -1))}><ArrowUp aria-hidden />Move up</DropdownMenuItem><DropdownMenuItem disabled={last} onSelect={() => run(moveContent.bind(null, website, row.id, 1))}><ArrowDown aria-hidden />Move down</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem onSelect={() => run(removeContent.bind(null, website, row.id))}><Trash2 aria-hidden />Remove</DropdownMenuItem></DropdownMenuContent></DropdownMenu>;
}

/** The website owner's view of one part: single records open as a form, lists as rows, the gallery as pictures. */
function OwnerCollection({ website, collection, rows, media }: EditorProps) {
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const hasImage = collection.fields.some((f) => f.type === "image");
  const examples = rows.some((r) => state(r) === "Example");
  const add = `Add ${collection.item.toLowerCase()}`;
  const controls = (r: Row, i: number, name: string) => r.removing ? <ActionButton variant="ghost" size="sm" action={undoRemoveContent.bind(null, website, r.id)}><Undo2 aria-hidden />Keep</ActionButton> : <><Button variant="outline" size="sm" aria-label={`Edit ${name}`} onClick={() => setEditing(r)}>Edit</Button><ItemMenu website={website} row={r} name={name} first={i === 0} last={i === rows.length - 1} /></>;
  const badge = (r: Row) => state(r) && <Tag>{state(r)}</Tag>;
  return (
    <section className="rounded-2xl border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-5 sm:px-7">
        <div><h2 className="text-lg font-semibold tracking-tight">{collection.label}</h2>{examples && <p className="mt-0.5 text-sm text-muted-foreground">{collection.singleton ? "This is example content. Replace it with your own." : "Items marked Example are not yours yet. Edit or remove them."}</p>}</div>
        {!collection.singleton && <Button onClick={() => setEditing("new")}><Plus aria-hidden />{add}</Button>}
      </div>
      {collection.singleton ? <div className="p-5 sm:p-7"><ItemForm key={JSON.stringify(rows[0]?.data ?? null)} inline website={website} collection={collection} row={rows[0] ?? null} media={media} onDone={() => {}} /></div>
        : rows.length === 0 ? <div className="px-5 py-14 text-center text-sm sm:px-7"><p className="font-medium">Nothing here yet</p><p className="mt-1 text-muted-foreground">This part stays hidden on your website until you add something.</p></div>
        : collection.key === "gallery" ? <ul className="grid grid-cols-1 gap-x-5 gap-y-7 p-5 min-[420px]:grid-cols-2 sm:p-7 xl:grid-cols-3">{rows.map((r, i) => { const name = summary(collection, r.data); return (
          <li key={r.id} className="min-w-0"><div className={cn("relative", r.removing && "opacity-40")}><Thumb src={String(r.data.image || r.data.video || "")} className="aspect-[4/3] w-full rounded-xl" /><span className="absolute left-2 top-2">{badge(r)}</span></div><p className={cn("mt-2 truncate text-sm font-medium", r.removing && "line-through")}>{name}</p><div className="mt-1.5 flex items-center justify-between">{controls(r, i, name)}</div></li>); })}</ul>
        : <ul className="divide-y">{rows.map((r, i) => { const name = summary(collection, r.data); return (
          <li key={r.id} className="flex items-center gap-4 px-5 py-4 sm:px-7">
            {hasImage && <Thumb src={String(r.data.image || r.data.video || "")} className="h-14 w-18 rounded-lg max-sm:w-14" />}
            <div className="min-w-0 flex-1"><p className={cn("truncate font-medium", r.removing && "text-muted-foreground line-through")}>{name}</p><p className="truncate text-sm text-muted-foreground">{r.data.price && <span className="mr-2.5 font-medium text-foreground">{r.data.price}</span>}{detail(r.data)}</p>{state(r) && <p className="mt-1.5 sm:hidden">{badge(r)}</p>}</div>
            <span className="shrink-0 max-sm:hidden">{badge(r)}</span>
            <div className="flex shrink-0 items-center gap-1">{controls(r, i, name)}</div>
          </li>); })}</ul>}
      <ItemDialog website={website} collection={collection} media={media} editing={editing} close={() => setEditing(null)} />
    </section>
  );
}

function AdminCollection({ website, collection, rows, media, editable, isDemo }: EditorProps) {
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const hasImage = collection.fields.some((f) => f.type === "image");
  const samples = rows.some((r) => r.isSample && !r.isDraft && !r.removing);
  return (
    <section className="rounded-xl border bg-card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">{collection.label}</h2>
        <div className="flex flex-wrap gap-2">
          {!isDemo && <ActionButton variant="ghost" size="sm" action={toggleCustomerEditing.bind(null, website, collection.key)}>Customer editing: {editable ? "on" : "off"}</ActionButton>}
          {samples && !isDemo && <ActionButton variant="outline" size="sm" action={confirmSamples.bind(null, website, collection.key)} confirm={{ title: "Keep this sample content?", description: "Only do this if the sample text, photos and prices are true for this business. It will count as real content.", label: "Yes, it is correct" }}>Sample is correct</ActionButton>}
          {(!collection.singleton || rows.length === 0) && <Button size="sm" onClick={() => setEditing("new")}><Plus aria-hidden />Add {collection.item.toLowerCase()}</Button>}
        </div>
      </div>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">Nothing here yet.</p> : (
        <ul className="-my-2 divide-y">{rows.map((r, i) => (
          <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            {hasImage && <Thumb src={String(r.data.image || r.data.logo || r.data.video || "")} className="size-12" />}
            <div className="min-w-0 flex-1 basis-40"><p className={cn("truncate text-sm font-medium", r.removing && "text-muted-foreground line-through")}>{summary(collection, r.data)}</p><p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">{r.data.price && <span>{r.data.price}</span>}{r.removing ? <Tag>Removed on publish</Tag> : r.isNew ? <Tag>New, not live</Tag> : r.isDraft ? <Tag>Edited, not live</Tag> : r.isSample && !isDemo && <Tag>Sample</Tag>}</p></div>
            <div className="flex">{r.removing ? <ActionButton variant="ghost" size="sm" action={undoRemoveContent.bind(null, website, r.id)}><Undo2 aria-hidden />Keep</ActionButton> : <>
              {!collection.singleton && <><ActionButton variant="ghost" size="icon" aria-label={`Move ${summary(collection, r.data)} up`} disabled={i === 0} action={moveContent.bind(null, website, r.id, -1)}><ArrowUp /></ActionButton><ActionButton variant="ghost" size="icon" aria-label={`Move ${summary(collection, r.data)} down`} disabled={i === rows.length - 1} action={moveContent.bind(null, website, r.id, 1)}><ArrowDown /></ActionButton></>}
              <Button variant="ghost" size="icon" aria-label={`Edit ${summary(collection, r.data)}`} onClick={() => setEditing(r)}><Pencil aria-hidden /></Button>
              {!collection.singleton && <ActionButton variant="ghost" size="icon" aria-label={`Remove ${summary(collection, r.data)}`} action={removeContent.bind(null, website, r.id)}><Trash2 /></ActionButton>}</>}</div>
          </li>))}</ul>
      )}
      <ItemDialog website={website} collection={collection} media={media} editing={editing} close={() => setEditing(null)} />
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
