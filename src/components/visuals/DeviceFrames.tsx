import Image from "next/image";
import type { ReactNode } from "react";

import type { MediaImage } from "@/lib/content/schema";
import { cn } from "@/lib/cn";

type BrowserFrameProps = {
  /** Domain shown in the address bar, e.g. sharksolarsystems.com */
  address: string | null;
  media: MediaImage | null;
  /** Shown when no screenshot is available yet. */
  fallback: ReactNode;
  className?: string;
  sizes?: string;
  priority?: boolean;
  /** Scroll a tall full-page capture when the parent group is hovered. */
  scrollOnHover?: boolean;
};

/**
 * Minimal desktop browser frame. Tall full-page captures scroll inside the
 * viewport on hover, giving a live sense of the site without leaving the page.
 */
export function BrowserFrame({ address, media, fallback, className, sizes = "(min-width: 1024px) 60vw, 90vw", priority, scrollOnHover = true }: BrowserFrameProps) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-[10px] border border-white/10 bg-[#0b0c0b] shadow-[0_40px_80px_-30px_rgb(0_0_0/0.55)] md:rounded-[14px]",
        className,
      )}
    >
      <div className="flex h-7 items-center gap-3 border-b border-white/[0.07] px-3 md:h-9 md:px-4" aria-hidden="true">
        <span className="flex gap-1.5">
          <span className="h-[7px] w-[7px] rounded-full bg-white/15" />
          <span className="h-[7px] w-[7px] rounded-full bg-white/15" />
          <span className="h-[7px] w-[7px] rounded-full bg-white/15" />
        </span>
        {address ? (
          <span className="label mx-auto flex h-[18px] max-w-[60%] items-center truncate rounded-full bg-white/[0.06] px-3 text-[0.5625rem] normal-case tracking-[0.02em] text-white/55 md:h-[22px] md:text-[0.625rem]">
            {address}
          </span>
        ) : null}
      </div>
      <div className="relative aspect-[16/10] overflow-hidden [container-type:size]">
        {media ? (
          <div
            className={cn(
              "absolute inset-x-0 top-0",
              scrollOnHover &&
                "transition-transform duration-[6s] ease-in-out group-hover/stage:translate-y-[calc(-100%+100cqh)] group-focus-visible/stage:translate-y-[calc(-100%+100cqh)]",
            )}
          >
            <Image
              src={media.src}
              alt={media.alt}
              width={media.width}
              height={media.height}
              sizes={sizes}
              priority={priority}
              className="h-auto w-full"
            />
          </div>
        ) : (
          fallback
        )}
      </div>
    </div>
  );
}

type PhoneFrameProps = {
  media: MediaImage | null;
  fallback: ReactNode;
  className?: string;
  sizes?: string;
};

/** Minimal phone frame for mobile previews. */
export function PhoneFrame({ media, fallback, className, sizes = "(min-width: 1024px) 18vw, 40vw" }: PhoneFrameProps) {
  return (
    <div
      className={cn(
        "rounded-[22px] border border-white/12 bg-[#0b0c0b] p-[5px] shadow-[0_40px_80px_-24px_rgb(0_0_0/0.6)] md:rounded-[30px] md:p-[7px]",
        className,
      )}
    >
      <div className="relative aspect-[9/19.5] overflow-hidden rounded-[17px] md:rounded-[23px]">
        {media ? (
          <Image src={media.src} alt={media.alt} fill sizes={sizes} className="object-cover object-top" />
        ) : (
          fallback
        )}
      </div>
    </div>
  );
}
