import type React from 'react';
import { useRef } from 'react';
import { Upload, Video } from 'lucide-react';
import type { ProfileWithColorimetry } from '../../lib/api';
import type { StageMode } from '../../hooks/useFittingStudio';

interface Props {
  profiles: ProfileWithColorimetry[];
  activeProfile: ProfileWithColorimetry;
  stageMode: StageMode;
  webcamActive: boolean;
  onSelectProfile: (id: string) => void;
  onStageModeChange: (mode: StageMode) => void;
  onPhotoSelected: (file: File) => void;
  onToggleWebcam: () => void;
}

/**
 * Ultra-restrained single-bar studio header:
 * Hairline underline tabs (3D Form · Split · Photo Try-On) + quiet Passport switcher + Photo/Cam text actions.
 */
export function ViewportToolbar({
  profiles,
  activeProfile,
  stageMode,
  webcamActive,
  onSelectProfile,
  onStageModeChange,
  onPhotoSelected,
  onToggleWebcam,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onPhotoSelected(file);
    e.target.value = '';
  };

  return (
    <div className="stage-topbar">
      <div className="editorial-tabs" role="tablist" aria-label="Viewport mode">
        {(
          [
            ['3d-webgl', '3D Form'],
            ['split', 'Split'],
            ['2d-photo', 'Photo Try-On'],
          ] as Array<[StageMode, string]>
        ).map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            role="tab"
            aria-selected={stageMode === mode}
            className={`editorial-tab ${stageMode === mode ? 'active' : ''}`}
            onClick={() => onStageModeChange(mode)}
          >
            {label}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <select
          aria-label="Active Fit Passport"
          value={activeProfile.id}
          onChange={(e) => onSelectProfile(e.target.value)}
          className="ghost-select"
        >
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.heightCm}cm)
            </option>
          ))}
        </select>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          style={{ display: 'none' }}
        />
        <button
          type="button"
          className="editorial-text-action"
          onClick={() => fileInputRef.current?.click()}
          title="Upload a real portrait for MediaPipe 33-pt Pose & Mesh-Warp"
        >
          <Upload size={11} /> Photo
        </button>
        <button
          type="button"
          className={`editorial-text-action ${webcamActive ? 'active' : ''}`}
          onClick={onToggleWebcam}
          title="Capture directly from webcam"
        >
          <Video size={11} /> {webcamActive ? 'Stop' : 'Cam'}
        </button>
      </div>
    </div>
  );
}
