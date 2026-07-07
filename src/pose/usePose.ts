import { useEffect, useRef, useState, type RefObject } from 'react';
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import type { Landmark } from './landmarks';

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

export type PoseStatus = 'loading' | 'ready' | 'error';

/**
 * Opens the webcam into `videoRef` and runs MediaPipe pose detection on every
 * frame, invoking `onFrame` with normalized landmarks. `onFrame` is read from
 * a ref so callers can pass a fresh closure each render without re-running
 * camera/model setup.
 */
export function usePose(
  videoRef: RefObject<HTMLVideoElement | null>,
  onFrame: (lms: Landmark[], timestampMs: number) => void,
) {
  const [status, setStatus] = useState<PoseStatus>('loading');
  const [error, setError] = useState<string>('');
  const onFrameRef = useRef(onFrame);
  onFrameRef.current = onFrame;

  useEffect(() => {
    let cancelled = false;
    let landmarker: PoseLandmarker | null = null;
    let stream: MediaStream | null = null;
    let rafId = 0;

    async function setup() {
      const video = videoRef.current;
      if (!video) return;
      try {
        const [fileset, mediaStream] = await Promise.all([
          FilesetResolver.forVisionTasks(WASM_URL),
          navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
            audio: false,
          }),
        ]);
        if (cancelled) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = mediaStream;
        landmarker = await PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numPoses: 1,
        });
        if (cancelled) return;

        video.srcObject = mediaStream;
        await video.play();
        if (cancelled) return;
        setStatus('ready');

        let lastVideoTime = -1;
        const loop = () => {
          if (cancelled || !landmarker) return;
          if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
            lastVideoTime = video.currentTime;
            const result = landmarker.detectForVideo(video, performance.now());
            const lms = result.landmarks[0];
            if (lms) onFrameRef.current(lms as Landmark[], performance.now());
          }
          rafId = requestAnimationFrame(loop);
        };
        rafId = requestAnimationFrame(loop);
      } catch (e) {
        if (cancelled) return;
        setStatus('error');
        if (e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError')) {
          setError('Camera access was denied. Poise needs your camera to track your form — enable it in your browser settings and reload.');
        } else if (e instanceof DOMException && e.name === 'NotFoundError') {
          setError('No camera found. Connect a webcam and reload.');
        } else {
          setError('Could not load the pose model. Check your internet connection and reload.');
        }
      }
    }

    setup();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      stream?.getTracks().forEach((t) => t.stop());
      landmarker?.close();
    };
  }, [videoRef]);

  return { status, error };
}
