import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AnthropometricProfile,
  GarmentSpec,
  LengthVariant,
  PostureMode,
  SizeCode,
} from '@atelier/core';
import {
  api,
  type FitSimulateResponse,
  type ProfileWithColorimetry,
  type TryOnResponse,
} from '../lib/api';
import {
  analyzePortraitImageCV,
  analyzePortraitImageCVAsync,
  renderCalibratedStudioPortrait,
  solveMeasurementsFromCalipers,
  type CaliperBand,
  type VisionScanResult,
} from '../lib/vision-cv';

export type StageMode = '3d-webgl' | 'split' | '2d-photo';

interface UseFittingStudioArgs {
  activeProfile: ProfileWithColorimetry;
  selectedGarment: GarmentSpec;
  byokClothsyKey: string;
  onProfileUpdated: (p: AnthropometricProfile) => void;
}

export function useFittingStudio({
  activeProfile,
  selectedGarment,
  byokClothsyKey,
  onProfileUpdated,
}: UseFittingStudioArgs) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  const [stageMode, setStageMode] = useState<StageMode>('3d-webgl');
  const [selectedSize, setSelectedSize] = useState<SizeCode | undefined>(undefined);
  const [lengthVariant, setLengthVariant] = useState<LengthVariant>('regular');
  const [postureMode, setPostureMode] = useState<PostureMode>(activeProfile.postureMode);

  const [simResult, setSimResult] = useState<FitSimulateResponse | null>(null);
  const [loadingSim, setLoadingSim] = useState(false);

  // Computer Vision, Webcam & Canvas State
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [scanningCv, setScanningCv] = useState(false);
  const [webcamActive, setWebcamActive] = useState(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const [visionScan, setVisionScan] = useState<VisionScanResult | null>(null);
  const [calipers, setCalipers] = useState<CaliperBand[]>([]);

  // Clothsy VTON State
  const [consentChecked, setConsentChecked] = useState(true);
  const [runningTryOn, setRunningTryOn] = useState(false);
  const [tryOnResult, setTryOnResult] = useState<TryOnResponse | null>(null);
  const [tryOnError, setTryOnError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      for (const track of mediaStreamRef.current?.getTracks() ?? []) {
        track.stop();
      }
    };
  }, []);

  useEffect(() => {
    setPostureMode(activeProfile.postureMode);
    setSelectedSize(undefined);
    setTryOnResult(null);
    if (!uploadedImageUrl) {
      const studioCanvas = renderCalibratedStudioPortrait(activeProfile, 340, 480);
      const scan = analyzePortraitImageCV(studioCanvas, activeProfile.heightCm);
      setVisionScan(scan);
      setCalipers(scan.calipers);
    }
  }, [activeProfile.id, activeProfile.heightCm, activeProfile.postureMode, uploadedImageUrl]);

  useEffect(() => {
    setSelectedSize(undefined);
    setTryOnResult(null);
    setTryOnError(null);
  }, [selectedGarment.sku]);

  useEffect(() => {
    let cancelled = false;
    setLoadingSim(true);
    api
      .simulateFit({
        sku: selectedGarment.sku,
        profile: {
          id: activeProfile.id,
          name: activeProfile.name,
          heightCm: activeProfile.heightCm,
          shoulderWidthCm: activeProfile.shoulderWidthCm,
          chestCm: activeProfile.chestCm,
          waistCm: activeProfile.waistCm,
          hipCm: activeProfile.hipCm,
          inseamCm: activeProfile.inseamCm,
          armLengthCm: activeProfile.armLengthCm,
          asymmetryOffsetCm: activeProfile.asymmetryOffsetCm,
          postureMode,
          fitPreference: activeProfile.fitPreference,
          sensorySensitivity: activeProfile.sensorySensitivity,
          skinHex: activeProfile.skinHex,
          source: activeProfile.source,
          calibrationConfidence: activeProfile.calibrationConfidence,
        },
        selectedSize,
        lengthVariant,
        postureMode,
      })
      .then((res) => {
        if (!cancelled) {
          setSimResult(res);
          if (!selectedSize) setLengthVariant(res.simulation.recommendedLength);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingSim(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedGarment.sku, activeProfile, selectedSize, lengthVariant, postureMode]);

  const applyVisionScanToProfile = useCallback(
    (dataUrl: string, scan: VisionScanResult) => {
      setUploadedImageUrl(dataUrl);
      setVisionScan(scan);
      setCalipers(scan.calipers);
      setStageMode('2d-photo');
      setTryOnError(null);
      setTryOnResult(null);

      onProfileUpdated({
        ...activeProfile,
        shoulderWidthCm: scan.estimated.shoulderWidthCm,
        chestCm: scan.estimated.chestCm,
        waistCm: scan.estimated.waistCm,
        hipCm: scan.estimated.hipCm,
        inseamCm: scan.estimated.inseamCm,
        armLengthCm: scan.estimated.armLengthCm,
        skinHex: scan.extractedSkinHex,
        source: 'cv-vision',
        calibrationConfidence: scan.confidence,
        updatedAt: new Date().toISOString(),
      });
    },
    [activeProfile, onProfileUpdated],
  );

  const handlePhotoFile = useCallback(
    (file: File) => {
      if (file.size > 4 * 1024 * 1024) {
        setTryOnError('Selected image exceeds 4 MB Clothsy API upload limit.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result);
        const img = new Image();
        img.onload = async () => {
          setScanningCv(true);
          try {
            const scan = await analyzePortraitImageCVAsync(img, activeProfile.heightCm, true);
            applyVisionScanToProfile(dataUrl, scan);
          } finally {
            setScanningCv(false);
          }
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    },
    [activeProfile.heightCm, applyVisionScanToProfile],
  );

  const startWebcam = useCallback(async () => {
    setWebcamError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 960 } },
        audio: false,
      });
      mediaStreamRef.current = stream;
      setWebcamActive(true);
      setStageMode('2d-photo');
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 60);
    } catch (err) {
      setWebcamError(err instanceof Error ? `Camera unavailable: ${err.message}` : 'Camera unavailable.');
    }
  }, []);

  const stopWebcam = useCallback(() => {
    for (const track of mediaStreamRef.current?.getTracks() ?? []) {
      track.stop();
    }
    mediaStreamRef.current = null;
    setWebcamActive(false);
  }, []);

  const captureWebcamFrame = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    const cap = document.createElement('canvas');
    cap.width = video.videoWidth || 480;
    cap.height = video.videoHeight || 640;
    const ctx = cap.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, cap.width, cap.height);
    const dataUrl = cap.toDataURL('image/jpeg', 0.9);
    stopWebcam();

    setScanningCv(true);
    try {
      const scan = await analyzePortraitImageCVAsync(cap, activeProfile.heightCm, true);
      applyVisionScanToProfile(dataUrl, scan);
    } finally {
      setScanningCv(false);
    }
  }, [activeProfile.heightCm, applyVisionScanToProfile, stopWebcam]);

  const handleCaliperChange = useCallback(
    (zone: CaliperBand['zone'], leftXNorm: number, rightXNorm: number) => {
      setCalipers((prev) => {
        const nextRaw = prev.map((c) =>
          c.zone === zone ? { ...c, leftXNorm, rightXNorm, landmarkConfidence: 0.98 } : c,
        );
        const solved = solveMeasurementsFromCalipers(
          nextRaw,
          activeProfile.heightCm,
          visionScan?.topYNorm ?? 0.07,
          visionScan?.bottomYNorm ?? 0.92,
          340 / 480,
        );

        onProfileUpdated({
          ...activeProfile,
          shoulderWidthCm: solved.estimated.shoulderWidthCm,
          chestCm: solved.estimated.chestCm,
          waistCm: solved.estimated.waistCm,
          hipCm: solved.estimated.hipCm,
          source: 'hybrid',
          calibrationConfidence: 0.97,
          updatedAt: new Date().toISOString(),
        });
        return solved.calipers;
      });
    },
    [activeProfile, visionScan, onProfileUpdated],
  );

  const handleRunTryOn = useCallback(async () => {
    setTryOnError(null);
    if (!consentChecked) {
      setTryOnError('Explicit biometric & image consent is required before Clothsy AI processing.');
      return;
    }
    setRunningTryOn(true);
    try {
      let photoSource = uploadedImageUrl;
      if (!photoSource) {
        const studioCanvas = renderCalibratedStudioPortrait(activeProfile, 340, 480);
        photoSource = studioCanvas.toDataURL('image/png');
      }
      const res = await api.runTryOn(
        {
          sku: selectedGarment.sku,
          profileId: activeProfile.id,
          size: selectedSize ?? simResult?.simulation.recommendedSize,
          lengthVariant,
          postureMode,
          photoSource,
          consent: true,
        },
        byokClothsyKey,
      );
      setTryOnResult(res);
      if (res.vton.resultUrl) setStageMode('2d-photo');
    } catch (err) {
      setTryOnError(err instanceof Error ? err.message : 'Virtual Try-On failed');
    } finally {
      setRunningTryOn(false);
    }
  }, [
    activeProfile,
    byokClothsyKey,
    consentChecked,
    lengthVariant,
    postureMode,
    selectedGarment.sku,
    selectedSize,
    simResult?.simulation.recommendedSize,
    uploadedImageUrl,
  ]);

  return {
    videoRef,
    stageMode,
    setStageMode,
    selectedSize,
    setSelectedSize,
    lengthVariant,
    setLengthVariant,
    postureMode,
    setPostureMode,
    simResult,
    loadingSim,
    uploadedImageUrl,
    setUploadedImageUrl,
    scanningCv,
    webcamActive,
    webcamError,
    visionScan,
    calipers,
    consentChecked,
    setConsentChecked,
    runningTryOn,
    tryOnResult,
    tryOnError,
    handlePhotoFile,
    startWebcam,
    stopWebcam,
    captureWebcamFrame,
    handleCaliperChange,
    handleRunTryOn,
  };
}
