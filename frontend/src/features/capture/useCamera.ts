import { useCallback, useEffect, useRef, useState } from "react";

import { toJpeg } from "./prepareImage";

export type CameraProblem = "denied" | "missing" | "failed";

/** The live viewfinder. Browsers allow it only on localhost or HTTPS. */
export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mounted = useRef(true);
  const [state, setState] = useState<"off" | "starting" | "on">("off");
  const [problem, setProblem] = useState<CameraProblem | null>(null);
  const supported = Boolean(navigator.mediaDevices?.getUserMedia);

  const release = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  // Never leave the camera running after the screen is gone
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      release();
    };
  }, [release]);

  useEffect(() => {
    const video = videoRef.current;
    if (state !== "on" || !video) return;
    video.srcObject = streamRef.current;
    void video.play()?.catch(() => {});
  }, [state]);

  async function start() {
    setProblem(null);
    setState("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1920 },
          height: { ideal: 1920 },
        },
      });
      streamRef.current = stream;
      if (!mounted.current) return release();
      setState("on");
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      setProblem(
        name === "NotAllowedError" ? "denied" : name === "NotFoundError" ? "missing" : "failed",
      );
      setState("off");
    }
  }

  function stop() {
    release();
    setState("off");
  }

  /** The current frame as a JPEG, or null if the picture has not arrived yet. */
  async function capture(name: string): Promise<File | null> {
    const video = videoRef.current;
    if (!video?.videoWidth) return null;
    return toJpeg(video, video.videoWidth, video.videoHeight, name);
  }

  return { videoRef, state, problem, supported, start, stop, capture };
}
