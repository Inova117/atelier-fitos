import type React from 'react';
import { Camera, X } from 'lucide-react';

interface Props {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onCapture: () => void;
  onClose: () => void;
}

export function WebcamCaptureOverlay({ videoRef, onCapture, onClose }: Props) {
  return (
    <div style={{ position: 'relative', background: '#141412' }}>
      <video
        ref={videoRef}
        playsInline
        muted
        style={{ width: '100%', height: 470, objectFit: 'cover', display: 'block' }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 20,
          border: '1px dashed rgba(250,248,244,0.55)',
          pointerEvents: 'none',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'center',
          paddingTop: 10,
        }}
      >
        <span
          className="font-mono"
          style={{
            fontSize: 10,
            background: 'rgba(20,20,18,0.72)',
            color: '#FAF8F4',
            padding: '4px 10px',
            letterSpacing: '0.1em',
          }}
        >
          STAND 2M BACK · FULL TORSO &amp; HIPS IN FRAME
        </span>
      </div>
      <div style={{ display: 'flex', gap: 10, padding: 12, background: 'var(--bg-surface)', borderTop: '1px solid var(--border-hairline)' }}>
        <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={onCapture}>
          <Camera size={13} /> Capture &amp; Extract 33-Pt Pose
        </button>
        <button type="button" className="btn" onClick={onClose} aria-label="Close webcam">
          <X size={13} />
        </button>
      </div>
    </div>
  );
}
