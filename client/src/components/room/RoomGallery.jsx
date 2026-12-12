import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import { cn } from '../../utils/cn';
import { getRoomGallery } from '../../utils/roomImages';
import { roomName } from '../../utils/roomContent';

export default function RoomGallery({ room }) {
  const images = getRoomGallery(room);
  const [active, setActive] = useState(0);
  const dialog = useRef(null);
  const label = roomName(room);

  const showPrevious = () => {
    setActive((index) => (index - 1 + images.length) % images.length);
  };

  const showNext = () => {
    setActive((index) => (index + 1) % images.length);
  };

  const onGalleryKey = (event) => {
    if (event.key === 'ArrowLeft') showPrevious();
    if (event.key === 'ArrowRight') showNext();
  };

  return (
    <div>
      <button
        type="button"
        onClick={() => dialog.current.showModal()}
        aria-label="Open full-screen gallery"
        aria-haspopup="dialog"
        className="group relative block w-full cursor-zoom-in overflow-hidden rounded-2xl border border-line bg-line/30"
      >
        <img
          src={images[active]}
          alt={`${label} interior, photo ${active + 1}`}
          className="aspect-[16/10] w-full object-cover"
        />
        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-ink/70 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur transition-colors group-hover:bg-ink/85">
          <Maximize2 className="h-3 w-3" aria-hidden="true" />
          View gallery
        </span>
      </button>

      {images.length > 1 ? (
        <div className="mt-3 grid grid-cols-4 gap-3">
          {images.map((image, index) => (
            <button
              key={image}
              type="button"
              onClick={() => setActive(index)}
              aria-label={`Show image ${index + 1}`}
              aria-pressed={active === index}
              className={cn(
                'overflow-hidden rounded-xl border-2 transition-opacity duration-150',
                active === index
                  ? 'border-forest opacity-100'
                  : 'border-transparent opacity-75 hover:opacity-100'
              )}
            >
              <img
                src={image}
                alt=""
                loading="lazy"
                className="aspect-[4/3] w-full object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}

        <dialog
          ref={dialog}
          onKeyDown={onGalleryKey}
          aria-label={`${label} photo gallery`}
          className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none flex-col bg-ink p-4 open:flex sm:p-6"
        >
          <div className="flex items-center justify-between text-white">
            <p className="text-sm text-white/80" aria-live="polite">
              {active + 1} / {images.length}
            </p>
            <button
              type="button"
              onClick={() => dialog.current.close()}
              aria-label="Close gallery"
              className="rounded-full p-2 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center">
            <button
              type="button"
              onClick={showPrevious}
              aria-label="Previous image"
              className="absolute left-0 rounded-full p-2 text-white/80 transition-colors hover:bg-white/10 hover:text-white sm:left-4"
            >
              <ChevronLeft className="h-7 w-7" aria-hidden="true" />
            </button>
            <img
              src={images[active]}
              alt={`${label} interior, photo ${active + 1}`}
              className="max-h-full max-w-full rounded-xl object-contain"
            />
            <button
              type="button"
              onClick={showNext}
              aria-label="Next image"
              className="absolute right-0 rounded-full p-2 text-white/80 transition-colors hover:bg-white/10 hover:text-white sm:right-4"
            >
              <ChevronRight className="h-7 w-7" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 flex justify-center gap-2">
            {images.map((image, index) => (
              <button
                key={image}
                type="button"
                onClick={() => setActive(index)}
                aria-label={`Show image ${index + 1}`}
                aria-pressed={active === index}
                className={cn(
                  'h-14 w-20 overflow-hidden rounded-lg border-2 transition-opacity',
                  active === index
                    ? 'border-white opacity-100'
                    : 'border-transparent opacity-60 hover:opacity-90'
                )}
              >
                <img src={image} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </dialog>
    </div>
  );
}
