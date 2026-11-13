"use client";
import { useEffect, useRef, useState } from "react";
import {
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import {
  progressForScene,
  sceneAtProgress,
  type WorkspaceModule,
} from "@/lib/scroll-tour";

export function useWorkspaceTour() {
  const target = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<WorkspaceModule>("Home");
  const [enabled, setEnabled] = useState(false);
  const [manual, setManual] = useState(false);
  const enabledRef = useRef(false);
  const manualRef = useRef(false);
  const { scrollYProgress } = useScroll({
    target,
    offset: ["start start", "end end"],
  });
  const progress = useSpring(scrollYProgress, { stiffness: 170, damping: 32 });
  const y = useTransform(progress, [0, 1], [0, 90]);
  useEffect(() => {
    const query = window.matchMedia(
      "(min-width:1200px) and (min-height:740px) and (prefers-reduced-motion:no-preference)",
    );
    const update = () => {
      enabledRef.current = query.matches;
      setEnabled(query.matches);
    };
    update();
    query.addEventListener("change", update);
    return () => {
      query.removeEventListener("change", update);
    };
  }, []);
  useEffect(() => {
    const interrupt = () => {
      if (!enabledRef.current) return;
      manualRef.current = false;
      setManual(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (
        (event.target as Element).closest(
          "input,select,textarea,[contenteditable=true]",
        )
      )
        return;
      if (
        [
          "PageDown",
          "PageUp",
          "ArrowDown",
          "ArrowUp",
          "Home",
          "End",
          " ",
        ].includes(event.key)
      )
        interrupt();
    };
    window.addEventListener("wheel", interrupt, { passive: true });
    window.addEventListener("touchstart", interrupt, { passive: true });
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("wheel", interrupt);
      window.removeEventListener("touchstart", interrupt);
      window.removeEventListener("keydown", key);
    };
  }, []);
  useMotionValueEvent(scrollYProgress, "change", (value) => {
    if (enabledRef.current && !manualRef.current)
      setActive(sceneAtProgress(value));
  });
  const pause = () => {
    manualRef.current = true;
    setManual(true);
  };
  const select = (module: WorkspaceModule) => {
    setActive(module);
    manualRef.current = false;
    setManual(false);
    const element = target.current;
    if (!enabledRef.current || !element) return;
    const top = element.getBoundingClientRect().top + window.scrollY;
    const destination =
      top +
      (element.clientHeight - window.innerHeight) * progressForScene(module);
    // Visual scene transitions animate independently; native scrolling is ready immediately.
    window.scrollTo({ top: destination, behavior: "instant" });
  };
  const resume = () => select(active);
  return {
    target,
    active,
    enabled,
    manual,
    progress,
    y,
    select,
    pause,
    resume,
  };
}
