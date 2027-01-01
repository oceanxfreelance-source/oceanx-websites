import Link from "next/link";
import { WaterSurface } from "./water";
import { Pic, str, WhatsAppIcon, whatsappUrl, type Ctx } from "./parts";

/** `chat={false}` leaves WhatsApp to the floating button, for heroes whose buttons sit in the same corner. */
function Actions({ ctx, className = "", chat = true }: { ctx: Ctx; className?: string; chat?: boolean }) {
  const wa = chat && whatsappUrl(ctx);
  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      {ctx.hasPage("contact") && <Link href={ctx.href("contact")} prefetch={false} className="btn">{str(ctx.one("hero"), "cta") || "Get in touch"}</Link>}
      {wa && <a href={wa} className="btn ghost !hidden sm:!inline-flex"><WhatsAppIcon />WhatsApp</a>}
    </div>
  );
}

/** "Breathe in. Drop under." becomes one line above the water and one below it. */
function splitHeadline(text: string): [string, string] {
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) ?? [text];
  if (sentences.length > 1) return [sentences[0].trim(), sentences.slice(1).join("").trim()];
  const words = text.split(" ");
  const half = Math.ceil(words.length / 2);
  return [words.slice(0, half).join(" "), words.slice(half).join(" ")];
}

export function Hero({ ctx, variant, overlay }: { ctx: Ctx; variant: string; overlay: boolean }) {
  const hero = ctx.one("hero");
  const headline = str(hero, "headline") || str(ctx.one("business"), "name") || ctx.bundle.site.name;
  const sub = str(hero, "subheadline");
  const image = str(hero, "image");
  const top = overlay ? "pt-32" : "pt-16";

  switch (variant) {
    case "centered":
      return (
        <section className={`on-photo relative grid min-h-[88svh] place-items-center pb-16 ${top}`}>
          <Pic src={image} video={str(hero, "video")} priority sizes="100vw" className="!absolute inset-0" /><div className="shade even" />
          <div className="wrap rise relative text-center"><h1 className="mx-auto max-w-5xl">{headline}</h1><p className="mx-auto mt-6 max-w-xl text-lg">{sub}</p><Actions ctx={ctx} className="mt-9 justify-center" /></div>
        </section>
      );
    case "split":
      return (
        <section data-tone="default" className={`grid lg:min-h-[86svh] lg:grid-cols-2 ${overlay ? "pt-20 lg:pt-0" : ""}`}>
          <div className="wrap rise flex flex-col justify-center py-16 lg:w-auto lg:max-w-2xl lg:px-14 lg:pt-28"><h1>{headline}</h1><p className="muted mt-6 max-w-lg text-lg">{sub}</p><Actions ctx={ctx} className="mt-9" /></div>
          <Pic src={image} video={str(hero, "video")} priority className="min-h-[58svh]" />
        </section>
      );
    case "editorial":
      return (
        <section data-tone="default" className={`pb-12 ${overlay ? "pt-36" : "pt-14"}`}>
          <div className="wrap rise"><h1 className="huge">{headline}</h1>
            <div className="mt-10 grid gap-8 lg:grid-cols-12">
              <Pic src={image} video={str(hero, "video")} priority className="r aspect-[4/3] lg:col-span-8 lg:aspect-[16/9]" />
              <div className="flex flex-col justify-end lg:col-span-4"><p className="text-lg">{sub}</p><Actions ctx={ctx} className="mt-7" /></div>
            </div>
          </div>
        </section>
      );
    case "framed":
      return (
        <section data-tone="default" className={`pb-10 ${overlay ? "pt-24" : "pt-4"}`}>
          <div className="relative mx-auto w-[min(100%-1.5rem,92rem)]">
            <Pic src={image} video={str(hero, "video")} priority sizes="100vw" className="r h-[52svh] lg:h-[78svh]" />
            <div className="card rise relative mx-4 -mt-16 p-7 sm:p-10 lg:absolute lg:bottom-10 lg:left-10 lg:m-0 lg:max-w-xl"><h1 className="!text-[calc(clamp(2rem,1.4rem+2.4vw,3.5rem)*var(--hs))]">{headline}</h1><p className="muted mt-4">{sub}</p><Actions ctx={ctx} className="mt-7" /></div>
          </div>
        </section>
      );
    case "panorama":
      return (
        <section data-tone="default" className={overlay ? "pt-36" : "pt-16"}>
          <div className="wrap rise text-center"><h1 className="mx-auto max-w-5xl">{headline}</h1><p className="muted mx-auto mt-6 max-w-xl text-lg">{sub}</p><Actions ctx={ctx} className="mt-8 justify-center" /></div>
          <Pic src={image} video={str(hero, "video")} priority sizes="100vw" className="mt-14 h-[46svh] lg:h-[62svh]" />
        </section>
      );
    case "collage":
      return (
        <section data-tone="default" className={`pb-12 ${overlay ? "pt-36" : "pt-14"}`}>
          <div className="wrap grid items-center gap-12 lg:grid-cols-12">
            <div className="rise lg:col-span-5"><h1>{headline}</h1><p className="muted mt-6 text-lg">{sub}</p><Actions ctx={ctx} className="mt-8" /></div>
            <div className="grid grid-cols-5 grid-rows-6 gap-4 lg:col-span-7 lg:h-[72svh]">
              <Pic src={image} video={str(hero, "video")} priority className="r col-span-3 row-span-6 min-h-96" />
              <Pic src={str(hero, "image2")} className="r col-span-2 row-span-3" sizes="25vw" />
              <Pic src={str(hero, "image3")} className="r col-span-2 row-span-3" sizes="25vw" />
            </div>
          </div>
        </section>
      );
    case "panel":
      return (
        <section data-tone="primary" className={`relative ${overlay ? "pt-20" : ""}`}>
          <div className="grid lg:min-h-[82svh] lg:grid-cols-[5fr_7fr]">
            <div className="rise flex flex-col justify-between gap-12 px-6 py-14 sm:px-10 lg:px-14 lg:py-20"><p className="max-w-sm text-lg">{sub}</p><div><h1>{headline}</h1><Actions ctx={ctx} className="mt-9" /></div></div>
            <Pic src={image} video={str(hero, "video")} priority className="min-h-[50svh]" />
          </div>
        </section>
      );
    case "waterline": {
      const [above, below] = splitHeadline(headline);
      return (
        <section className="on-photo waterline">
          <div className="waterline-stage">
            <div data-water className="pic air z-[1]"><Pic src={str(hero, "image2") || image} priority sizes="100vw" className="!absolute inset-0" /></div>
            <div data-water className="pic"><Pic src={image} video={str(hero, "video")} priority sizes="100vw" className="!absolute inset-0 [&_img]:object-[40%_50%]" /></div>
            <WaterSurface />
            <div className="waterline-shade z-[2]" />
            <h1 className="wrap z-[3]"><span className="above rise">{above} </span><span className="below rise">{below}</span></h1>
            <div className="waterline-foot z-[3]"><div className="wrap rise"><p className="max-w-sm text-lg">{sub}</p><Actions ctx={ctx} chat={false} className="mt-6" /></div></div>
          </div>
        </section>
      );
    }
    case "poster":
      return (
        <section className={`on-photo relative flex min-h-[94svh] flex-col justify-between pb-10 ${overlay ? "pt-32" : "pt-14"}`}>
          <Pic src={image} video={str(hero, "video")} priority sizes="100vw" className="!absolute inset-0 max-lg:[&_img]:object-[34%_50%]" /><div className="shade even" />
          <h1 className="huge wrap rise relative">{headline}</h1>
          <div className="wrap relative"><p className="max-w-md pr-16 text-lg sm:pr-0">{sub}</p><Actions ctx={ctx} chat={false} className="mt-6" /></div>
        </section>
      );
    default:
      return (
        <section className={`on-photo relative flex min-h-[90svh] items-end pb-16 lg:pb-24 ${top}`}>
          <Pic src={image} video={str(hero, "video")} priority sizes="100vw" className="!absolute inset-0" /><div className="shade" />
          <div className="wrap rise relative"><h1 className="max-w-4xl">{headline}</h1><p className="mt-6 max-w-xl text-lg">{sub}</p><Actions ctx={ctx} className="mt-9" /></div>
        </section>
      );
  }
}
