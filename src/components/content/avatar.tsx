import { mediaUrl } from "@/lib/media";

export function Avatar({ name, photoKey, size = "h-16 w-16 text-xl" }: { name: string; photoKey: string | null; size?: string }) {
  const url = mediaUrl(photoKey);
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-tint font-bold text-brand-deep ${size}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : name.charAt(0)}
    </span>
  );
}
