import { Monitor, RotateCw, Smartphone, Tablet } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import {
  buildSandboxDocument,
  isSandboxMessage,
  SANDBOX_PERMISSIONS,
  type SandboxMessage,
  type SandboxSource,
} from '@/lib/sandbox';

export type Device = 'desktop' | 'tablet' | 'mobile';
const DEVICE_WIDTH: Record<Device, string> = { desktop: '100%', tablet: '768px', mobile: '390px' };

interface LivePreviewProps {
  source: SandboxSource;
  /** Receive console output from the frame (editor console panel). */
  onConsole?: (msg: SandboxMessage) => void;
  showToolbar?: boolean;
  className?: string;
}

/**
 * Renders a component inside an isolated sandbox iframe with a Desktop / Tablet / Mobile switch.
 * See `lib/sandbox.ts` for the security model.
 */
export function LivePreview({
  source,
  onConsole,
  showToolbar = true,
  className,
}: LivePreviewProps) {
  const [device, setDevice] = useState<Device>('desktop');
  const [reloadKey, setReloadKey] = useState(0);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const doc = useMemo(
    () => buildSandboxDocument(source, { bridge: Boolean(onConsole) }),
    [source, onConsole],
  );

  useEffect(() => {
    if (!onConsole) return;
    const onMessage = (e: MessageEvent) => {
      // Only trust messages coming from *our* frame: sandboxed frames have origin "null",
      // so the window reference is the reliable check.
      if (e.source !== frameRef.current?.contentWindow || !isSandboxMessage(e.data)) return;
      onConsole(e.data);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onConsole]);

  const devices: Array<[Device, typeof Monitor]> = [
    ['desktop', Monitor],
    ['tablet', Tablet],
    ['mobile', Smartphone],
  ];

  return (
    <div className={cn('flex h-full flex-col', className)}>
      {showToolbar && (
        <div className="flex h-10 shrink-0 items-center justify-between border-b border-line px-3">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
            <span className="ml-3 text-xs text-subtle">Live preview · sandboxed</span>
          </div>
          <div className="flex items-center gap-0.5 rounded-lg border border-line bg-elevated/60 p-0.5">
            {devices.map(([d, Icon]) => (
              <button
                key={d}
                onClick={() => setDevice(d)}
                className={cn(
                  'grid h-6 w-7 place-items-center rounded-md text-muted transition-colors',
                  device === d && 'bg-surface text-fg shadow-sm',
                )}
                aria-label={`${d} viewport`}
                aria-pressed={device === d}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            ))}
            <button
              onClick={() => setReloadKey((k) => k + 1)}
              className="grid h-6 w-7 place-items-center rounded-md text-muted hover:text-fg"
              aria-label="Reload preview"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
      <div className="bg-grid flex flex-1 justify-center overflow-auto bg-elevated/40">
        <iframe
          key={reloadKey}
          ref={frameRef}
          title="Component preview"
          sandbox={SANDBOX_PERMISSIONS}
          referrerPolicy="no-referrer"
          srcDoc={doc}
          className={cn(
            'h-full min-h-[320px] border-0 bg-white transition-[width] duration-300',
            device !== 'desktop' && 'my-4 rounded-xl border border-line shadow-card',
          )}
          style={{ width: DEVICE_WIDTH[device] }}
        />
      </div>
    </div>
  );
}

/**
 * Gallery thumbnail: the real component, rendered at 2× size and scaled down by 50% so it looks
 * like a crisp screenshot. Only mounted when scrolled into view (IntersectionObserver), and
 * `pointer-events: none` keeps the whole card clickable.
 */
export function PreviewThumbnail({ source, active }: { source: SandboxSource; active: boolean }) {
  const doc = useMemo(() => buildSandboxDocument(source), [source]);
  if (!active) return <div className="skeleton h-full w-full rounded-none" />;
  return (
    <iframe
      title="Thumbnail preview"
      sandbox={SANDBOX_PERMISSIONS}
      referrerPolicy="no-referrer"
      srcDoc={doc}
      tabIndex={-1}
      loading="lazy"
      className="pointer-events-none h-[200%] w-[200%] origin-top-left scale-50 border-0"
    />
  );
}
